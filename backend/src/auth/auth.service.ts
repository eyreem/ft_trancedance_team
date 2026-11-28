import { Injectable } from "@nestjs/common";
import { Prisma, type User, type UserStatus } from "@prisma/client";
import bcrypt from "bcrypt";
import { createHash, randomBytes } from "node:crypto";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { UserResponseDto } from "../common/errors/user-response.dto.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { CreateAdminUserDto } from "./dto/create-admin-user.dto.js";
import { UpdateAdminUserDto } from "./dto/update-admin-user.dto.js";
import { UpdateRoleDto } from "./dto/update-role.dto.js";
import { PrismaService } from "../prisma.service.js";
import type { AuthenticatedUser } from "./authorization.types.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { LoginRateLimitService } from "./login-rate-limit.service.js";
import { PageQueryDto } from "../rooms/room-query.dto.js";
import { recordAudit } from "../common/audit-log.js";
import { Clock } from "../bookings/clock.service.js";
import { CampusChanges } from "../bookings/campus-changes.js";
import { cancelFutureUserBookings } from "../bookings/account-bookings.js";

const BCRYPT_ROUNDS = 12;
export const SESSION_COOKIE_NAME = "sid";
const sessionTtlDays = Number(process.env.SESSION_TTL_DAYS ?? "7");
export const SESSION_TTL_MS =
  (Number.isInteger(sessionTtlDays) && sessionTtlDays > 0 ? sessionTtlDays : 7) * 86_400_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly loginRateLimit: LoginRateLimitService,
    private readonly changes: CampusChanges,
    private readonly clock: Clock,
  ) {}

  async register(dto: RegisterDto): Promise<UserResponseDto> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: dto.fullName,
            email: dto.email,
            passwordHash,
            acceptedTermsAt: new Date(),
            role: "STUDENT",
            status: "PENDING",
          },
        });
        const recipients = await this.notifications.notifyAdmins(
          tx,
          "New application",
          `${user.name} is waiting for account approval.`,
          {
            type: "application.created",
            targetType: "user",
            targetId: user.id,
            data: { userName: user.name },
          },
        );
        return { user, recipients };
      });
      this.notifications.publishFor(result.recipients);
      return this.toUserResponse(result.user);
    } catch (error) {
      this.throwDuplicateEmail(error);
      throw error;
    }
  }

  async login(dto: LoginDto, clientAddress = "unknown", previousToken?: string) {
    await this.loginRateLimit.assertAllowed(dto.email, clientAddress);
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      this.loginRateLimit.recordFailure(dto.email, clientAddress);
      throw new AppException(401, ErrorCode.INVALID_CREDENTIALS, "Invalid email or password");
    }
    await this.loginRateLimit.reset(dto.email, clientAddress);
    const token = randomBytes(32).toString("base64url");
    const current = await this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, user.id);
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (!current || current.passwordHash !== user.passwordHash) {
        throw new AppException(401, ErrorCode.INVALID_CREDENTIALS, "Invalid email or password");
      }
      this.assertApproved(current.status);
      if (previousToken) {
        await tx.session.deleteMany({
          where: { tokenHash: this.hashToken(previousToken) },
        });
      }
      await tx.session.create({
        data: {
          tokenHash: this.hashToken(token),
          userId: current.id,
          expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        },
      });
      return current;
    });
    return { token, user: this.toUserResponse(current) };
  }

  async getUserBySessionToken(token: string): Promise<AuthenticatedUser> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: this.hashToken(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date()) {
      if (session) await this.prisma.session.deleteMany({ where: { id: session.id } });
      throw new AppException(401, ErrorCode.UNAUTHENTICATED, "Authentication required");
    }
    return session.user;
  }

  async findUserBySessionToken(token: string) {
    return this.toUserResponse(await this.getUserBySessionToken(token));
  }

  async logout(token: string | undefined): Promise<void> {
    if (token)
      await this.prisma.session.deleteMany({
        where: { tokenHash: this.hashToken(token) },
      });
  }

  async createAdminUser(dto: CreateAdminUserDto, actorId: string): Promise<UserResponseDto> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        await this.lockAdminMutations(tx, actorId);
        const user = await tx.user.create({
          data: {
            name: dto.name,
            email: dto.email,
            passwordHash,
            role: dto.role ?? "STUDENT",
            status: "APPROVED",
          },
        });
        await this.notifications.createInTransaction(
          tx,
          user.id,
          "Account created",
          "An administrator created your approved account.",
          { type: "account.created", targetType: "user", targetId: user.id },
        );
        const recipients = await this.notifications.notifyAdmins(
          tx,
          "Account created",
          `${user.name} was added by an administrator.`,
          {
            type: "user.created",
            targetType: "user",
            targetId: user.id,
            data: { userName: user.name },
          },
          actorId,
        );
        await recordAudit(tx, {
          actorId,
          action: "user.created",
          targetType: "user",
          targetId: user.id,
          after: this.auditUser(user),
        });
        return { user, recipients };
      });
      this.notifications.publishFor([result.user.id, ...result.recipients]);
      return this.toUserResponse(result.user);
    } catch (error) {
      this.throwDuplicateEmail(error);
      throw error;
    }
  }

  async listUsers(query?: PageQueryDto) {
    const [users, total] = await this.prisma.$transaction(
      [
        this.prisma.user.findMany({
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          ...(query ? { skip: (query.page - 1) * query.pageSize, take: query.pageSize } : {}),
        }),
        this.prisma.user.count(),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    return {
      users: users.map((user) => this.toUserResponse(user)),
      ...(query ? { total, page: query.page, pageSize: query.pageSize } : {}),
    };
  }

  async updateAdminUser(
    userId: string,
    dto: UpdateAdminUserDto,
    actorId: string,
  ): Promise<UserResponseDto> {
    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.password !== undefined)
      data.passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        await this.lockAdminMutations(tx, actorId);
        const target = await this.findLockedUser(tx, userId);
        if (target.isPrimaryAdmin && dto.role === "STUDENT")
          throw new AppException(
            403,
            ErrorCode.PRIMARY_ADMIN_PROTECTED,
            "The first administrator cannot lose administrator access",
          );
        if (dto.role === "ADMIN" && target.role !== "ADMIN" && target.status !== "APPROVED")
          throw new AppException(
            409,
            ErrorCode.ADMIN_APPROVAL_REQUIRED,
            "Only approved accounts can become administrators",
          );
        this.assertCannotDemoteSelf(userId, actorId, dto.role);
        await this.assertApprovedAdminRemains(tx, target, dto.role);
        const user = await tx.user.update({ where: { id: userId }, data });
        const accessChanged = data.passwordHash !== undefined || target.role !== user.role;
        if (accessChanged) await tx.session.deleteMany({ where: { userId } });
        await this.notifications.createInTransaction(
          tx,
          userId,
          "Account updated",
          "An administrator updated your account.",
          { type: "account.updated", targetType: "user", targetId: userId },
        );
        const recipients = await this.notifications.notifyAdmins(
          tx,
          "Account updated",
          `${user.name} was updated by an administrator.`,
          {
            type: "user.updated",
            targetType: "user",
            targetId: userId,
            data: { userName: user.name },
          },
          actorId,
        );
        await recordAudit(tx, {
          actorId,
          action: "user.updated",
          targetType: "user",
          targetId: userId,
          before: this.auditUser(target),
          after: this.auditUser(user),
        });
        return { user, recipients, accessChanged };
      });
      this.notifications.publishFor([userId, ...result.recipients]);
      if (result.accessChanged) this.changes.publish({ kind: "account.changed", userId });
      return this.toUserResponse(result.user);
    } catch (error) {
      this.throwDuplicateEmail(error);
      throw error;
    }
  }

  updateUserRole(userId: string, role: UpdateRoleDto["role"], actorId: string) {
    return this.updateAdminUser(userId, { role }, actorId);
  }

  async deleteUser(userId: string, actorId: string): Promise<{ message: string }> {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockAdminMutations(tx, actorId);
      if (userId === actorId)
        throw new AppException(
          403,
          ErrorCode.FORBIDDEN,
          "Administrators cannot delete their own account",
        );
      const user = await this.findLockedUser(tx, userId);
      if (user.isPrimaryAdmin)
        throw new AppException(
          403,
          ErrorCode.PRIMARY_ADMIN_PROTECTED,
          "The first administrator cannot be deleted",
        );
      await this.assertApprovedAdminRemains(tx, user, null);
      const now = this.clock.now();
      const active = await tx.booking.findFirst({
        where: {
          userId,
          status: "confirmed",
          startsAt: { lte: now },
          endsAt: { gt: now },
        },
        select: { id: true, endsAt: true },
      });
      if (active)
        throw new AppException(
          409,
          ErrorCode.ACTIVE_BOOKING_EXISTS,
          "Wait until the current booking finishes before deleting this account",
          [
            {
              field: "userId",
              rule: "activeBooking",
              message: `Current booking ends at ${active.endsAt.toISOString()}`,
            },
          ],
        );
      const cancelled = await cancelFutureUserBookings(
        tx,
        userId,
        actorId,
        "account.deleted",
        now,
        this.notifications,
      );
      await tx.apiKey.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "Account deleted",
        `${user.name} was deleted; future bookings were cancelled.`,
        {
          type: "user.deleted",
          targetType: "user",
          targetId: userId,
          data: { userName: user.name, cancelledCount: cancelled.length },
        },
      );
      await tx.user.delete({ where: { id: userId } });
      await recordAudit(tx, {
        actorId,
        action: "user.deleted",
        targetType: "user",
        targetId: userId,
        before: { role: user.role, status: user.status },
        after: { cancelledCount: cancelled.length },
      });
      return { cancelled, recipients };
    });
    this.notifications.publishFor(result.recipients);
    this.changes.publish({ kind: "account.changed", userId });
    for (const booking of result.cancelled)
      this.changes.publish({
        kind: "booking.cancelled",
        bookingId: booking.id,
        roomId: booking.roomId,
        userId,
      });
    return { message: "User deleted successfully" };
  }

  async updateAccountStatus(userId: string, status: UserStatus, actorId: string) {
    if (status === "PENDING")
      throw new AppException(
        409,
        ErrorCode.ACCOUNT_STATUS_CONFLICT,
        "Use approve, reject, suspend or reactivate; an existing account cannot be reset to pending",
      );
    const result = await this.changeAccountStatus(userId, status, actorId);
    return this.toUserResponse(result);
  }

  async approveAccount(userId: string, actorId: string) {
    await this.changeAccountStatus(userId, "APPROVED", actorId, "PENDING");
    return {
      id: userId,
      status: "APPROVED" as const,
      message: "Account approved successfully",
    };
  }

  async rejectAccount(userId: string, actorId: string) {
    await this.changeAccountStatus(userId, "REJECTED", actorId, "PENDING");
    return {
      id: userId,
      status: "REJECTED" as const,
      message: "Account rejected successfully",
    };
  }

  async suspendAccount(userId: string, actorId: string) {
    await this.changeAccountStatus(userId, "SUSPENDED", actorId, "APPROVED");
    return {
      id: userId,
      status: "SUSPENDED" as const,
      message: "Account suspended successfully",
    };
  }

  async reactivateAccount(userId: string, actorId: string) {
    await this.changeAccountStatus(userId, "APPROVED", actorId, "SUSPENDED");
    return {
      id: userId,
      status: "APPROVED" as const,
      message: "Account reactivated successfully",
    };
  }

  private async changeAccountStatus(
    userId: string,
    next: Exclude<UserStatus, "PENDING">,
    actorId: string,
    expected?: UserStatus,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockAdminMutations(tx, actorId);
      if (userId === actorId && next !== "APPROVED") {
        throw new AppException(
          403,
          ErrorCode.FORBIDDEN,
          "Administrators cannot disable their own access",
        );
      }
      const user = await this.findLockedUser(tx, userId);
      if (user.isPrimaryAdmin && next !== "APPROVED")
        throw new AppException(
          403,
          ErrorCode.PRIMARY_ADMIN_PROTECTED,
          "The first administrator cannot be suspended or rejected",
        );
      const valid =
        (user.status === "PENDING" && (next === "APPROVED" || next === "REJECTED")) ||
        (user.status === "APPROVED" && next === "SUSPENDED") ||
        (user.status === "SUSPENDED" && next === "APPROVED");
      if (!valid || (expected && user.status !== expected))
        throw new AppException(
          409,
          ErrorCode.ACCOUNT_STATUS_CONFLICT,
          `Cannot change an account from ${user.status} to ${next}`,
        );
      if (next !== "APPROVED") await this.assertApprovedAdminRemains(tx, user, null);
      const now = this.clock.now();
      const cancelled =
        next === "SUSPENDED"
          ? await cancelFutureUserBookings(
              tx,
              userId,
              actorId,
              "account.suspended",
              now,
              this.notifications,
            )
          : [];
      const updated = await tx.user.update({
        where: { id: userId },
        data: { status: next },
      });
      await tx.session.deleteMany({ where: { userId } });
      const action =
        next === "APPROVED"
          ? user.status === "SUSPENDED"
            ? "reactivated"
            : "approved"
          : next === "REJECTED"
            ? "rejected"
            : "suspended";
      await this.notifications.createInTransaction(
        tx,
        userId,
        `Account ${action}`,
        `Your account has been ${action}.`,
        { type: `account.${action}`, targetType: "user", targetId: userId },
      );
      const recipients = await this.notifications.notifyAdmins(
        tx,
        `Account ${action}`,
        `${user.name} was ${action}.`,
        {
          type: `user.${action}`,
          targetType: "user",
          targetId: userId,
          data: { userName: user.name },
        },
        actorId,
      );
      await recordAudit(tx, {
        actorId,
        action: "user.status_changed",
        targetType: "user",
        targetId: userId,
        before: { role: user.role, status: user.status },
        after: { role: user.role, status: next },
      });
      return { updated, recipients, cancelled };
    });
    this.notifications.publishFor([userId, ...result.recipients]);
    this.changes.publish({ kind: "account.changed", userId });
    for (const booking of result.cancelled)
      this.changes.publish({
        kind: "booking.cancelled",
        bookingId: booking.id,
        roomId: booking.roomId,
        userId,
      });
    return result.updated;
  }

  private async lockAdminMutations(tx: Prisma.TransactionClient, actorId: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('admin-access-change'))`;
    const actor = await tx.user.findUnique({ where: { id: actorId } });
    if (!actor || actor.role !== "ADMIN" || actor.status !== "APPROVED")
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "An approved administrator account is required",
      );
  }

  private async lockUser(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
  }

  private async findLockedUser(tx: Prisma.TransactionClient, userId: string) {
    await this.lockUser(tx, userId);
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
    return user;
  }

  private async assertApprovedAdminRemains(
    tx: Prisma.TransactionClient,
    target: Pick<User, "role" | "status">,
    nextRole: "STUDENT" | "ADMIN" | null | undefined,
  ) {
    if (
      target.role !== "ADMIN" ||
      target.status !== "APPROVED" ||
      nextRole === "ADMIN" ||
      nextRole === undefined
    )
      return;
    const count = await tx.user.count({
      where: { role: "ADMIN", status: "APPROVED" },
    });
    if (count <= 1)
      throw new AppException(
        409,
        ErrorCode.ACCOUNT_STATUS_CONFLICT,
        "At least one approved administrator must remain",
      );
  }

  private assertCannotDemoteSelf(userId: string, actorId: string, role?: "STUDENT" | "ADMIN") {
    if (userId === actorId && role === "STUDENT")
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Administrators cannot remove their own admin role",
      );
  }

  private assertApproved(status: UserStatus) {
    if (status === "PENDING")
      throw new AppException(403, ErrorCode.ACCOUNT_PENDING, "Account is pending approval");
    if (status === "REJECTED")
      throw new AppException(403, ErrorCode.ACCOUNT_REJECTED, "Account was rejected");
    if (status === "SUSPENDED")
      throw new AppException(403, ErrorCode.ACCOUNT_SUSPENDED, "Account is suspended");
  }

  private hashToken(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }

  private throwDuplicateEmail(error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppException(409, ErrorCode.EMAIL_ALREADY_EXISTS, "Email is already registered");
    }
  }

  private auditUser(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
    };
  }

  toUserResponse(user: AuthenticatedUser): UserResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
      isPrimaryAdmin: user.isPrimaryAdmin ?? false,
    };
  }
}
