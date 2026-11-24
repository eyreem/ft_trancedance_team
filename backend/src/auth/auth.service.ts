import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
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

const BCRYPT_ROUNDS = 12;
export const SESSION_COOKIE_NAME = "sid";
const sessionTtlDays = Number.parseInt(process.env.SESSION_TTL_DAYS ?? "7", 10);
export const SESSION_TTL_MS =
  (Number.isFinite(sessionTtlDays) && sessionTtlDays > 0 ? sessionTtlDays : 7) *
  24 *
  60 *
  60 *
  1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly loginRateLimitService: LoginRateLimitService,
  ) {}

  async register(dto: RegisterDto): Promise<UserResponseDto> {
    const email = dto.email;
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new AppException(
        409,
        ErrorCode.EMAIL_ALREADY_EXISTS,
        "Email is already registered",
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.fullName,
          email,
          passwordHash,
          acceptedTermsAt: new Date(),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new AppException(
          409,
          ErrorCode.EMAIL_ALREADY_EXISTS,
          "Email is already registered",
        );
      }

      throw error;
    }
  }

  async login(
    dto: LoginDto,
    clientAddress = "unknown",
  ): Promise<{ user: UserResponseDto; token: string }> {
    this.loginRateLimitService.assertAllowed(dto.email, clientAddress);
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      this.loginRateLimitService.recordFailure(dto.email, clientAddress);
      throw new AppException(
        401,
        ErrorCode.INVALID_CREDENTIALS,
        "Invalid email or password",
      );
    }

    this.loginRateLimitService.reset(dto.email, clientAddress);

    if (user.status === "SUSPENDED") {
      throw new AppException(
        403,
        ErrorCode.ACCOUNT_SUSPENDED,
        "Account is suspended",
      );
    }
    if (user.status === "PENDING") {
      throw new AppException(
        403,
        ErrorCode.ACCOUNT_PENDING,
        "Account is pending approval",
      );
    }
    if (user.status === "REJECTED") {
      throw new AppException(
        403,
        ErrorCode.ACCOUNT_REJECTED,
        "Account was rejected",
      );
    }

    const token = randomBytes(32).toString("base64url");
    await this.prisma.session.create({
      data: {
        tokenHash: this.hashToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });

    return { token, user: this.toUserResponse(user) };
  }

  async createAdminUser(dto: CreateAdminUserDto): Promise<UserResponseDto> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          passwordHash,
          role: dto.role ?? "STUDENT",
        },
      });
      return this.toUserResponse(user);
    } catch (error) {
      this.throwDuplicateEmail(error);
      throw error;
    }
  }

  async listUsers(): Promise<{ users: UserResponseDto[] }> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: "asc" },
    });
    return { users: users.map((user) => this.toUserResponse(user)) };
  }

  async updateAdminUser(
    userId: string,
    dto: UpdateAdminUserDto,
    actorId: string,
  ): Promise<UserResponseDto> {
    const data: {
      name?: string;
      email?: string;
      role?: "STUDENT" | "ADMIN";
      passwordHash?: string;
    } = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.password !== undefined) {
      data.passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    }

    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        await this.lockAdminMutations(transaction);
        const target = await transaction.user.findUnique({
          where: { id: userId },
          select: { id: true, role: true, status: true },
        });
        if (!target) {
          throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
        }
        this.assertCannotDemoteSelf(userId, actorId, data.role);
        await this.assertApprovedAdminRemains(transaction, target, data.role);
        const updated = await transaction.user.update({
          where: { id: userId },
          data,
        });
        if (data.passwordHash !== undefined) {
          await transaction.session.deleteMany({ where: { userId } });
        }
        return updated;
      });
      return this.toUserResponse(user);
    } catch (error) {
      if (this.isPrismaError(error, "P2025")) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
      }
      this.throwDuplicateEmail(error);
      throw error;
    }
  }

  async updateUserRole(
    userId: string,
    dto: UpdateRoleDto["role"],
    actorId: string,
  ): Promise<UserResponseDto> {
    const user = await this.prisma.$transaction(async (transaction) => {
      await this.lockAdminMutations(transaction);

      const target = await transaction.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true, status: true },
      });
      if (!target) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
      }
      this.assertCannotDemoteSelf(userId, actorId, dto);

      if (target.role === dto) {
        return transaction.user.findUniqueOrThrow({ where: { id: userId } });
      }

      await this.assertApprovedAdminRemains(transaction, target, dto);

      return transaction.user.update({
        where: { id: userId },
        data: { role: dto },
      });
    });

    return this.toUserResponse(user);
  }

  async deleteUser(
    userId: string,
    actorId: string,
  ): Promise<{ message: string }> {
    try {
      await this.prisma.$transaction(async (transaction) => {
        await this.lockAdminMutations(transaction);
        if (userId === actorId) {
          throw new AppException(
            403,
            ErrorCode.FORBIDDEN,
            "Administrators cannot delete their own account",
          );
        }
        const target = await transaction.user.findUnique({
          where: { id: userId },
          select: { id: true, role: true, status: true },
        });
        if (!target) {
          throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
        }
        await this.assertApprovedAdminRemains(transaction, target, null);
        await transaction.user.delete({ where: { id: userId } });
      });
      return { message: "User deleted successfully" };
    } catch (error) {
      if (this.isPrismaError(error, "P2025")) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
      }
      throw error;
    }
  }

  private async lockAdminMutations(
    transaction: Prisma.TransactionClient,
  ): Promise<void> {
    await transaction.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtext('admin-access-change'));
    `;
  }

  private async assertApprovedAdminRemains(
    transaction: Prisma.TransactionClient,
    target: { role: string; status: string },
    nextRole: "STUDENT" | "ADMIN" | null | undefined,
  ): Promise<void> {
    const removesApprovedAdmin =
      target.role === "ADMIN" &&
      target.status === "APPROVED" &&
      (nextRole === null || (nextRole !== undefined && nextRole !== "ADMIN"));
    if (!removesApprovedAdmin) return;

    const approvedAdminCount = await transaction.user.count({
      where: { role: "ADMIN", status: "APPROVED" },
    });
    if (approvedAdminCount <= 1) {
      throw new AppException(
        409,
        ErrorCode.ACCOUNT_STATUS_CONFLICT,
        "At least one approved administrator must remain",
      );
    }
  }

  private assertCannotDemoteSelf(
    userId: string,
    actorId: string,
    nextRole: "STUDENT" | "ADMIN" | undefined,
  ): void {
    if (userId === actorId && nextRole === "STUDENT") {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Administrators cannot remove their own admin role",
      );
    }
  }

  async getUserBySessionToken(token: string): Promise<AuthenticatedUser> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: this.hashToken(token) },
      include: { user: true },
    });

    if (!session || session.expiresAt <= new Date()) {
      if (session) {
        await this.prisma.session.deleteMany({ where: { id: session.id } });
      }
      throw new AppException(
        401,
        ErrorCode.UNAUTHENTICATED,
        "Authentication required",
      );
    }

    return session.user;
  }

  async findUserBySessionToken(token: string): Promise<UserResponseDto> {
    return this.toUserResponse(await this.getUserBySessionToken(token));
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }

    await this.prisma.session.deleteMany({
      where: { tokenHash: this.hashToken(token) },
    });
  }

  async updateAccountStatus(
    userId: string,
    status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED",
    actorId: string,
  ): Promise<UserResponseDto> {
    this.assertAdminCanChangeOwnAccess(userId, actorId, status);
    if (status === "APPROVED") {
      await this.approveAccount(userId);
      return this.getUserResponseById(userId);
    }
    if (status === "REJECTED") {
      await this.rejectAccount(userId);
      return this.getUserResponseById(userId);
    }
    if (status === "SUSPENDED") {
      await this.suspendAccount(userId, actorId);
      return this.getUserResponseById(userId);
    }

    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        await this.lockAdminMutations(transaction);
        const target = await transaction.user.findUnique({
          where: { id: userId },
          select: { id: true, role: true, status: true },
        });
        if (!target) {
          throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
        }
        await this.assertApprovedAdminRemains(transaction, target, null);
        return transaction.user.update({
          where: { id: userId },
          data: { status },
        });
      });
      return this.toUserResponse(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
      }
      throw error;
    }
  }

  async approveAccount(
    userId: string,
  ): Promise<{ id: string; status: "APPROVED"; message: string }> {
    const result = await this.transitionAccountStatus(
      userId,
      "APPROVED",
      "Account approved successfully",
    );
    await this.notificationsService.create(
      userId,
      "Account approved",
      "Your account has been approved.",
    );
    return result;
  }

  async rejectAccount(
    userId: string,
  ): Promise<{ id: string; status: "REJECTED"; message: string }> {
    const result = await this.transitionAccountStatus(
      userId,
      "REJECTED",
      "Account rejected successfully",
    );
    await this.notificationsService.create(
      userId,
      "Account rejected",
      "Your account has been rejected.",
    );
    return result;
  }

  async suspendAccount(
    userId: string,
    actorId: string,
  ): Promise<{ id: string; status: "SUSPENDED"; message: string }> {
    this.assertAdminCanChangeOwnAccess(userId, actorId, "SUSPENDED");
    const result = await this.prisma.$transaction(async (transaction) => {
      await this.lockAdminMutations(transaction);
      const target = await transaction.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true, status: true },
      });
      if (!target) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
      }
      await this.assertApprovedAdminRemains(transaction, target, null);
      const updated = await transaction.user.updateMany({
        where: { id: userId, status: "APPROVED" },
        data: { status: "SUSPENDED" },
      });

      if (updated.count === 0) {
        return null;
      }

      await transaction.session.deleteMany({ where: { userId } });
      return {
        id: userId,
        status: "SUSPENDED" as const,
        message: "Account suspended successfully",
      };
    });

    if (result) {
      await this.notificationsService.create(
        userId,
        "Account suspended",
        "Your account has been suspended.",
      );
      return result;
    }

    await this.throwAccountStatusConflict(userId, "APPROVED");
    throw new Error("Unreachable account suspension state");
  }

  async reactivateAccount(
    userId: string,
  ): Promise<{ id: string; status: "APPROVED"; message: string }> {
    const result = await this.prisma.$transaction(async (transaction) => {
      await this.lockAdminMutations(transaction);
      return transaction.user.updateMany({
        where: { id: userId, status: "SUSPENDED" },
        data: { status: "APPROVED" },
      });
    });

    if (result.count === 0) {
      await this.throwAccountStatusConflict(userId, "SUSPENDED");
      throw new Error("Unreachable account reactivation state");
    }

    const response = {
      id: userId,
      status: "APPROVED" as const,
      message: "Account reactivated successfully",
    };
    await this.notificationsService.create(
      userId,
      "Account reactivated",
      "Your account has been reactivated.",
    );
    return response;
  }

  private assertAdminCanChangeOwnAccess(
    userId: string,
    actorId: string,
    status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED",
  ): void {
    if (userId === actorId && status !== "APPROVED") {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Administrators cannot disable their own access",
      );
    }
  }

  private async getUserResponseById(userId: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
    }
    return this.toUserResponse(user);
  }

  private async throwAccountStatusConflict(
    userId: string,
    expectedStatus: "APPROVED" | "SUSPENDED",
  ): Promise<never> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true },
    });

    if (!user) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
    }

    throw new AppException(
      409,
      ErrorCode.ACCOUNT_STATUS_CONFLICT,
      `Account must be ${expectedStatus} to perform this action`,
    );
  }

  private async transitionAccountStatus<T extends "APPROVED" | "REJECTED">(
    userId: string,
    status: T,
    message: string,
  ): Promise<{ id: string; status: T; message: string }> {
    const result = await this.prisma.$transaction(async (transaction) => {
      await this.lockAdminMutations(transaction);
      return transaction.user.updateMany({
        where: { id: userId, status: "PENDING" },
        data: { status },
      });
    });

    if (result.count === 0) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { status: true },
      });

      if (!user) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "User not found");
      }

      throw new AppException(
        409,
        ErrorCode.ACCOUNT_STATUS_CONFLICT,
        `Account is already ${user.status.toLowerCase()}`,
      );
    }

    return { id: userId, status, message };
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private isPrismaError(error: unknown, code: string): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === code
    );
  }

  private throwDuplicateEmail(error: unknown): void {
    if (this.isPrismaError(error, "P2002")) {
      throw new AppException(
        409,
        ErrorCode.EMAIL_ALREADY_EXISTS,
        "Email is already registered",
      );
    }
  }

  toUserResponse(user: {
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
    createdAt: Date;
  }): UserResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
