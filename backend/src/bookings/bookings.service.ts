import { CampusChanges } from "../bookings/campus-changes.js";
import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { Clock } from "./clock.service.js";
import {
  CAMPUS_TIMEZONE,
  HOUR_MS,
  hourlySlots,
  parseInstant,
  validateStart,
} from "./booking-time.js";
import type { BookingQueryDto, CreateBookingDto } from "./booking.dto.js";
import type { CreateBookingDto as PublicCreateBookingDto } from "./dto/create-booking.dto.js";

export type PublicBooking = {
  id: string;
  roomId: string;
  startTime: string;
  endTime: string;
  createdAt: string;
  status: string;
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rooms: RoomsService,
    private readonly clock: Clock,
    private readonly events: CampusChanges,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    dto: CreateBookingDto,
    actor: AuthenticatedUser,
    apiKeyId?: string,
    expectedEnd?: string,
  ) {
    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          // Serialize this student's requests before counting their bookings.
          // Always lock the user first, then the room, to keep lock ordering clear.
          await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${actor.id} FOR UPDATE`;
          const user = await tx.user.findUnique({ where: { id: actor.id } });
          if (!user || user.role !== "STUDENT" || user.status !== "APPROVED") {
            throw new AppException(
              403,
              ErrorCode.FORBIDDEN,
              "Only approved students can reserve a room",
            );
          }
          if (apiKeyId) await this.assertKeyOwner(tx, apiKeyId, actor.id);
          await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${dto.roomId} FOR UPDATE`;
          const room = await tx.room.findUnique({ where: { id: dto.roomId } });
          if (!room)
            throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
          if (!room.active)
            throw new AppException(
              409,
              ErrorCode.ROOM_INACTIVE,
              "This room is not accepting bookings",
            );

          // Recheck the time after waiting for locks, not before the transaction.
          const now = this.clock.now();
          const startsAt = validateStart(dto.startsAt, now);
          const upcoming = await tx.booking.count({
            where: {
              userId: actor.id,
              status: "confirmed",
              startsAt: { gt: now },
            },
          });
          if (upcoming >= 2) {
            throw new AppException(
              409,
              ErrorCode.BOOKING_LIMIT_REACHED,
              "At most two upcoming confirmed bookings are allowed",
            );
          }
          const endsAt = new Date(startsAt.getTime() + HOUR_MS);
          if (
            expectedEnd &&
            parseInstant(expectedEnd).getTime() !== endsAt.getTime()
          ) {
            throw new AppException(
              400,
              ErrorCode.VALIDATION_ERROR,
              "The end time must match the booking duration calculated by the server",
            );
          }
          const personalOverlap = await tx.booking.findFirst({
            where: {
              userId: actor.id,
              status: "confirmed",
              startsAt: { lt: endsAt },
              endsAt: { gt: startsAt },
            },
            select: { id: true },
          });
          if (personalOverlap)
            throw new AppException(
              409,
              ErrorCode.SLOT_UNAVAILABLE,
              "You already have a booking during this period",
            );
          if (await this.overlaps(tx, dto.roomId, startsAt, endsAt)) {
            throw new AppException(
              409,
              ErrorCode.SLOT_UNAVAILABLE,
              "The room is already booked for this hour",
            );
          }
          const booking = await tx.booking.create({
            data: {
              userId: actor.id,
              roomId: dto.roomId,
              apiKeyId,
              startsAt,
              endsAt,
              ...(apiKeyId ? { startTime: startsAt, endTime: endsAt } : {}),
            },
          });
          await recordAudit(tx, {
            actorId: actor.id,
            action: "booking.created",
            targetType: "booking",
            targetId: booking.id,
            after: {
              roomId: booking.roomId,
              userId: booking.userId,
              startsAt: booking.startsAt.toISOString(),
              endsAt: booking.endsAt.toISOString(),
              status: booking.status,
            },
          });
          await this.notifications.createInTransaction(
            tx,
            actor.id,
            "Booking confirmed",
            `Your booking for ${room.name} is confirmed.`,
            {
              type: "booking.created",
              targetType: "booking",
              targetId: booking.id,
              data: {
                roomName: room.name,
                startsAt: startsAt.toISOString(),
                endsAt: endsAt.toISOString(),
              },
            },
          );
          const recipients = await this.notifications.notifyAdmins(
            tx,
            "New booking",
            `${user.name} booked ${room.name}.`,
            {
              type: "booking.created",
              targetType: "booking",
              targetId: booking.id,
              data: {
                userName: user.name,
                roomName: room.name,
                startsAt: startsAt.toISOString(),
                endsAt: endsAt.toISOString(),
              },
            },
          );
          return { booking, recipients };
        },
        { maxWait: 10_000, timeout: 10_000 },
      );
      const { booking, recipients } = result;
      this.notifications.publishFor([actor.id, ...recipients]);
      this.events.publish({
        userId: actor.id,
        kind: "booking.created",
        bookingId: booking.id,
        roomId: booking.roomId,
      });
      return booking;
    } catch (error) {
      if (this.isBookingConflict(error)) {
        throw new AppException(
          409,
          ErrorCode.SLOT_UNAVAILABLE,
          "The room is already booked for this hour",
        );
      }
      throw error;
    }
  }

  async cancel(id: string, actor: AuthenticatedUser, apiKeyId?: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const initial = await tx.booking.findUnique({ where: { id } });
      if (!initial)
        throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
      if (initial.userId)
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${initial.userId} FOR UPDATE`;
      const currentActor = await tx.user.findUnique({
        where: { id: actor.id },
      });
      if (!currentActor || currentActor.status !== "APPROVED") {
        throw new AppException(
          403,
          ErrorCode.FORBIDDEN,
          "An approved account is required",
        );
      }
      if (apiKeyId && currentActor.role !== "STUDENT") {
        throw new AppException(
          403,
          ErrorCode.FORBIDDEN,
          "An approved student account is required",
        );
      }
      if (apiKeyId) await this.assertKeyOwner(tx, apiKeyId, actor.id);
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
      const booking = await tx.booking.findUnique({
        where: { id },
        include: { room: true },
      });
      if (
        !booking ||
        (currentActor.role !== "ADMIN" && booking.userId !== actor.id) ||
        (apiKeyId && booking.apiKeyId !== apiKeyId)
      ) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
      }
      if (booking.status === "cancelled")
        return { booking, changed: false, recipients: [] };
      const now = this.clock.now();
      if (booking.startsAt <= now)
        throw new AppException(
          409,
          ErrorCode.BOOKING_ALREADY_STARTED,
          "A booking can only be cancelled before it starts",
        );
      const reason =
        currentActor.role === "ADMIN" ? "admin.cancelled" : "student.cancelled";
      const updated = await tx.booking.update({
        where: { id },
        data: {
          status: "cancelled",
          cancelledAt: now,
          cancellationReason: reason,
          cancelledBy: actor.id,
        },
      });
      if (booking.userId)
        await this.notifications.createInTransaction(
          tx,
          booking.userId,
          "Booking cancelled",
          `Your booking for ${booking.room.name} was cancelled.`,
          {
            type: "booking.cancelled",
            targetType: "booking",
            targetId: id,
            data: { roomName: booking.room.name, reason },
          },
        );
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "Booking cancelled",
        `A booking for ${booking.room.name} was cancelled.`,
        {
          type: "booking.cancelled",
          targetType: "booking",
          targetId: id,
          data: { roomName: booking.room.name, reason },
        },
        currentActor.role === "ADMIN" ? actor.id : undefined,
      );
      await recordAudit(tx, {
        actorId: actor.id,
        action: "booking.cancelled",
        targetType: "booking",
        targetId: id,
        before: { status: booking.status },
        after: { status: updated.status, reason },
      });
      return { booking: updated, changed: true, recipients };
    });
    if (result.changed) {
      this.notifications.publishFor([
        ...result.recipients,
        ...(result.booking.userId ? [result.booking.userId] : []),
      ]);
      this.events.publish({
        kind: "booking.cancelled",
        bookingId: result.booking.id,
        roomId: result.booking.roomId,
        userId: result.booking.userId,
      });
    }
    return result.booking;
  }

  async list(query: BookingQueryDto, actor: AuthenticatedUser) {
    if (actor.role !== "ADMIN" && query.userId && query.userId !== actor.id) {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Students can only view their own bookings",
      );
    }
    const from = query.from ? parseInstant(query.from) : undefined;
    const to = query.to ? parseInstant(query.to) : undefined;
    if (from && to && from >= to)
      throw new AppException(
        400,
        ErrorCode.VALIDATION_ERROR,
        "from must be earlier than to",
      );
    const now = this.clock.now();
    const periods: Record<BookingQueryDto["period"], Prisma.BookingWhereInput> =
      {
        all: {},
        upcoming: { startsAt: { gt: now } },
        past: { endsAt: { lte: now } },
        current: { startsAt: { lte: now }, endsAt: { gt: now } },
      };
    const where: Prisma.BookingWhereInput = {
      userId: actor.role === "ADMIN" ? query.userId : actor.id,
      roomId: query.roomId,
      room: query.type ? { type: query.type } : undefined,
      status: query.status,
      AND: [periods[query.period], { startsAt: { gte: from, lt: to } }],
    };
    const [items, total] = await this.prisma.$transaction(
      [
        this.prisma.booking.findMany({
          where,
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
          orderBy: [{ startsAt: "asc" }, { id: "asc" }],
          include: { room: true },
        }),
        this.prisma.booking.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async availability(roomId: string, date: string, actor: AuthenticatedUser) {
    const room = await this.rooms.findVisibleRoom(roomId, actor.role);
    const candidates = hourlySlots(date, this.clock.now());
    const slots = room.active ? candidates : [];
    const bookings = slots.length
      ? await this.prisma.booking.findMany({
          where: {
            roomId,
            status: "confirmed",
            startsAt: { lt: new Date(slots[slots.length - 1].endsAt) },
            endsAt: { gt: new Date(slots[0].startsAt) },
          },
          select: { startsAt: true, endsAt: true },
        })
      : [];
    return {
      roomId,
      date,
      timezone: CAMPUS_TIMEZONE,
      slots: slots.map((slot) => ({
        ...slot,
        available: !bookings.some(
          ({ startsAt, endsAt }) =>
            startsAt.getTime() < Date.parse(slot.endsAt) &&
            endsAt.getTime() > Date.parse(slot.startsAt),
        ),
      })),
    };
  }

  async listForApiKey(
    apiKeyId: string,
    query: { page: number; pageSize: number } = { page: 1, pageSize: 20 },
  ): Promise<{ bookings: PublicBooking[] }> {
    const bookings = await this.prisma.booking.findMany({
      where: { apiKeyId },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });
    return { bookings: bookings.map((booking) => this.toPublic(booking)) };
  }

  async getForApiKey(id: string, apiKeyId: string): Promise<PublicBooking> {
    const booking = await this.prisma.booking.findFirst({
      where: { id, apiKeyId },
    });
    if (!booking) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
    }
    return this.toPublic(booking);
  }

  async createForApiKey(
    apiKeyId: string,
    dto: PublicCreateBookingDto,
  ): Promise<PublicBooking> {
    const student = await this.studentForKey(apiKeyId);
    const booking = await this.create(
      { roomId: dto.roomId, startsAt: dto.startTime },
      student,
      apiKeyId,
      dto.endTime,
    );
    return this.toPublic(booking);
  }

  async cancelForApiKey(id: string, apiKeyId: string): Promise<PublicBooking> {
    const student = await this.studentForKey(apiKeyId);
    return this.toPublic(await this.cancel(id, student, apiKeyId));
  }

  private async studentForKey(apiKeyId: string) {
    const key = await this.prisma.apiKey.findUnique({
      where: { id: apiKeyId },
      include: { user: true },
    });
    if (
      !key ||
      !key.user ||
      key.revokedAt ||
      (key.expiresAt && key.expiresAt <= this.clock.now())
    ) {
      throw new AppException(
        403,
        ErrorCode.STUDENT_IDENTITY_REQUIRED,
        "An active key linked to an approved student is required",
      );
    }
    return key.user;
  }

  private async assertKeyOwner(
    tx: Prisma.TransactionClient,
    apiKeyId: string,
    userId: string,
  ) {
    await tx.$queryRaw`SELECT "id" FROM "ApiKey" WHERE "id" = ${apiKeyId} FOR UPDATE`;
    const key = await tx.apiKey.findUnique({ where: { id: apiKeyId } });
    if (
      !key ||
      key.userId !== userId ||
      key.revokedAt ||
      (key.expiresAt && key.expiresAt <= this.clock.now()) ||
      !key.scopes.includes("bookings:write")
    ) {
      throw new AppException(
        401,
        ErrorCode.API_KEY_INVALID,
        "Invalid or inactive booking key",
      );
    }
  }

  private overlaps(
    tx: Prisma.TransactionClient,
    roomId: string,
    start: Date,
    end: Date,
  ) {
    return tx.booking.findFirst({
      where: {
        roomId,
        status: "confirmed",
        startsAt: { lt: end },
        endsAt: { gt: start },
      },
      select: { id: true },
    });
  }

  private isBookingConflict(error: unknown): boolean {
    if (!(error instanceof Error)) return false;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      return true;
    return (
      error.message.includes("23P01") ||
      error.message.includes("Booking_confirmed_room_period_excl")
    );
  }

  private toPublic(booking: {
    id: string;
    roomId: string;
    startTime: Date | null;
    endTime: Date | null;
    startsAt: Date;
    endsAt: Date;
    createdAt: Date;
    status: string;
  }): PublicBooking {
    return {
      id: booking.id,
      roomId: booking.roomId,
      startTime: (booking.startTime ?? booking.startsAt).toISOString(),
      endTime: (booking.endTime ?? booking.endsAt).toISOString(),
      createdAt: booking.createdAt.toISOString(),
      status: booking.status,
    };
  }
}
