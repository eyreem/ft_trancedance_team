import { CampusChanges } from "../bookings/campus-changes.js";
import { Injectable } from "@nestjs/common";
import { Prisma, type Booking } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { Clock } from "./clock.service.js";
import {
  CAMPUS_TIMEZONE,
  HOUR_MS,
  BOOKING_WINDOW_MS,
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
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rooms: RoomsService,
    private readonly clock: Clock,
    private readonly events: CampusChanges,
  ) {}

  async create(dto: CreateBookingDto, actor: AuthenticatedUser) {
    try {
      const booking = await this.prisma.$transaction(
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
          if (await this.overlaps(tx, dto.roomId, startsAt, endsAt)) {
            throw new AppException(409, ErrorCode.SLOT_UNAVAILABLE, "The room is already booked for this hour");
          }
          const booking = await tx.booking.create({
            data: {
              userId: actor.id,
              roomId: dto.roomId,
              startsAt,
              endsAt,
            },
          });
          await recordAudit(tx, {
            actorId: actor.id, action: "booking.created", targetType: "booking", targetId: booking.id,
            after: { roomId: booking.roomId, userId: booking.userId, startsAt: booking.startsAt.toISOString(), endsAt: booking.endsAt.toISOString(), status: booking.status },
          });
          return booking;
        },
        { maxWait: 10_000, timeout: 10_000 },
      );
      this.events.publish({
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

  async cancel(id: string, actor: AuthenticatedUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking || (actor.role !== "ADMIN" && booking.userId !== actor.id)) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
      }
      if (booking.status === "cancelled") return { booking, changed: false };
      const now = this.clock.now();
      if (booking.startsAt <= now) {
        throw new AppException(
          409,
          ErrorCode.BOOKING_ALREADY_STARTED,
          "A booking can only be cancelled before it starts",
        );
      }
      const updated = await tx.booking.update({
        where: { id },
        data: { status: "cancelled", cancelledAt: now },
      });
      await recordAudit(tx, {
        actorId: actor.id, action: "booking.cancelled", targetType: "booking", targetId: id,
        before: { roomId: booking.roomId, userId: booking.userId, status: booking.status },
        after: { roomId: updated.roomId, userId: updated.userId, status: updated.status, cancelledAt: now.toISOString() },
      });
      return { booking: updated, changed: true };
    });
    if (result.changed)
      this.events.publish({
        kind: "booking.cancelled",
        bookingId: result.booking.id,
        roomId: result.booking.roomId,
      });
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
        available: !bookings.some(({ startsAt, endsAt }) =>
          startsAt.getTime() < Date.parse(slot.endsAt) && endsAt.getTime() > Date.parse(slot.startsAt)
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
    const now = this.clock.now();
    const startTime = validateStart(dto.startTime, now);
    const endTime = parseInstant(dto.endTime);
    if (endTime.getTime() - startTime.getTime() !== HOUR_MS) {
      throw new AppException(
        400,
        ErrorCode.VALIDATION_ERROR,
        "Public API bookings must last exactly one hour",
      );
    }

    let booking: Booking;
    try {
      booking = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "ApiKey" WHERE "id" = ${apiKeyId} FOR UPDATE`;
        await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${dto.roomId} FOR UPDATE`;
        const room = await tx.room.findUnique({ where: { id: dto.roomId } });
        if (!room || !room.active) {
          throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
        }
        if (startTime <= this.clock.now()) {
          throw new AppException(
            400,
            ErrorCode.VALIDATION_ERROR,
            "Booking must have a future start time before its end time",
          );
        }
        if (endTime.getTime() - startTime.getTime() !== HOUR_MS ||
            startTime.getTime() - this.clock.now().getTime() > BOOKING_WINDOW_MS) {
          throw new AppException(400, ErrorCode.VALIDATION_ERROR, "Choose a full-hour booking within the next 14 days");
        }
        const upcoming = await tx.booking.count({
          where: { apiKeyId, status: "confirmed", startsAt: { gt: this.clock.now() } },
        });
        if (upcoming >= 2) {
          throw new AppException(409, ErrorCode.BOOKING_LIMIT_REACHED, "At most two upcoming confirmed bookings are allowed per API key");
        }
        if (await this.overlaps(tx, dto.roomId, startTime, endTime)) {
          throw new AppException(409, ErrorCode.CONFLICT, "Room is already booked for this period");
        }
        const booking = await tx.booking.create({
          data: {
            roomId: dto.roomId,
            apiKeyId,
            startTime,
            endTime,
            startsAt: startTime,
            endsAt: endTime,
          },
        });
        await recordAudit(tx, {
          actorId: `api-key:${apiKeyId}`, action: "booking.created", targetType: "booking", targetId: booking.id,
          after: { roomId: booking.roomId, startsAt: booking.startsAt.toISOString(), endsAt: booking.endsAt.toISOString(), status: booking.status },
        });
        return booking;
      });
    } catch (error) {
      if (this.isBookingConflict(error)) {
        throw new AppException(409, ErrorCode.CONFLICT, "Room is already booked for this period");
      }
      throw error;
    }
    this.events.publish({ kind: "booking.created", bookingId: booking.id, roomId: booking.roomId });
    return this.toPublic(booking);
  }

  private overlaps(tx: Prisma.TransactionClient, roomId: string, start: Date, end: Date) {
    return tx.booking.findFirst({
      where: { roomId, status: "confirmed", startsAt: { lt: end }, endsAt: { gt: start } },
      select: { id: true },
    });
  }

  private isBookingConflict(error: unknown): boolean {
    if (!(error instanceof Error)) return false;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) return true;
    return error.message.includes("23P01") ||
      error.message.includes("Booking_confirmed_room_period_excl");
  }

  private toPublic(booking: {
    id: string;
    roomId: string;
    startTime: Date | null;
    endTime: Date | null;
    startsAt: Date;
    endsAt: Date;
    createdAt: Date;
  }): PublicBooking {
    return {
      id: booking.id,
      roomId: booking.roomId,
      startTime: (booking.startTime ?? booking.startsAt).toISOString(),
      endTime: (booking.endTime ?? booking.endsAt).toISOString(),
      createdAt: booking.createdAt.toISOString(),
    };
  }
}
