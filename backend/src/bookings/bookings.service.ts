import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { Clock } from "./clock.service.js";
import {
  CAMPUS_TIMEZONE,
  HOUR_MS,
  hourlySlots,
  parseInstant,
  validateStart,
} from "./booking-time.js";
import type { BookingQueryDto, CreateBookingDto } from "./booking.dto.js";

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rooms: RoomsService,
    private readonly clock: Clock,
  ) {}

  async create(dto: CreateBookingDto, actor: AuthenticatedUser) {
    try {
      return await this.prisma.$transaction(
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
          return tx.booking.create({
            data: {
              userId: actor.id,
              roomId: dto.roomId,
              startsAt,
              endsAt: new Date(startsAt.getTime() + HOUR_MS),
            },
          });
        },
        { maxWait: 10_000, timeout: 10_000 },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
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
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking || (actor.role !== "ADMIN" && booking.userId !== actor.id)) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
      }
      if (booking.status === "cancelled") return booking;
      const now = this.clock.now();
      if (booking.startsAt <= now) {
        throw new AppException(
          409,
          ErrorCode.BOOKING_ALREADY_STARTED,
          "A booking can only be cancelled before it starts",
        );
      }
      return tx.booking.update({
        where: { id },
        data: { status: "cancelled", cancelledAt: now },
      });
    });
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
            startsAt: { in: slots.map((slot) => new Date(slot.startsAt)) },
          },
          select: { startsAt: true },
        })
      : [];
    const occupied = new Set(
      bookings.map((booking) => booking.startsAt.toISOString()),
    );
    return {
      roomId,
      date,
      timezone: CAMPUS_TIMEZONE,
      slots: slots.map((slot) => ({
        ...slot,
        available: !occupied.has(slot.startsAt),
      })),
    };
  }
}
