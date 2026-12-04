import { reservations } from "../monitoring/metrics.js";
import { Injectable } from "@nestjs/common";
import { Prisma, type Booking, type Room, type User } from "@prisma/client";
import { CampusChanges } from "./campus-changes.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import { RoomsService, roomPhoto } from "../rooms/rooms.service.js";
import {
  NotificationsService,
  type NotificationDetails,
} from "../notifications/notifications.service.js";
import { Clock } from "./clock.service.js";
import {
  CAMPUS_TIMEZONE,
  bookingInterval,
  campusMidnight,
  addDays,
  hourlySlots,
  parseInstant,
  LATE_CANCELLATION_MS,
  withinRoomHours,
} from "./booking-time.js";
import {
  bookingPolicy,
  quotaWeekBookings,
  assertQuota,
  quotaReason,
  studentUsage,
  remainingPlaces,
  type BookingPeriod,
} from "./booking-policy.js";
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

type BookingWithRoom = Booking & { room: Room };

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
          const user = await this.lockBookingStudent(tx, actor.id, apiKeyId);
          const room = await this.lockBookingRoom(tx, dto.roomId);

          const now = this.clock.now();
          const { startsAt, endsAt } = bookingInterval(dto.startsAt, room.type, now);
          const weekly = await quotaWeekBookings(tx, actor.id, now);
          assertQuota(weekly, room.type, startsAt);
          if (expectedEnd && parseInstant(expectedEnd).getTime() !== endsAt.getTime()) {
            throw new AppException(
              400,
              ErrorCode.VALIDATION_ERROR,
              "The end time must match the booking duration calculated by the server",
            );
          }
          await this.checkRequestAvailability(tx, actor.id, room, { startsAt, endsAt });

          const booking = await tx.booking.create({
            data: {
              userId: actor.id,
              roomId: dto.roomId,
              roomType: room.type,
              policyVersion: 3,
              createdAt: now,
              apiKeyId,
              startsAt,
              endsAt,
              status: "pending",
              ...(apiKeyId ? { startTime: startsAt, endTime: endsAt } : {}),
            },
          });
          const recipients = await this.recordRequest(tx, booking, user, room);
          return { booking, recipients };
        },
        { maxWait: 10_000, timeout: 10_000 },
      );
      reservations.inc();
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
      const { booking, actor: currentActor } = await this.lockCancellation(
        tx,
        id,
        actor.id,
        apiKeyId,
      );

      if (booking.status === "cancelled" || booking.status === "rejected")
        return { booking, changed: false, recipients: [] };
      const now = this.clock.now();
      if (booking.startsAt <= now)
        throw new AppException(
          409,
          ErrorCode.BOOKING_ALREADY_STARTED,
          "A booking can only be cancelled before it starts",
        );
      const late =
        currentActor.role === "STUDENT" &&
        booking.status === "confirmed" &&
        booking.startsAt.getTime() - now.getTime() <= LATE_CANCELLATION_MS;
      let reason = "student.cancelled";
      if (currentActor.role === "ADMIN") reason = "admin.cancelled";
      else if (late) reason = "student.cancelled_late";
      const updated = await tx.booking.update({
        where: { id },
        data: {
          status: "cancelled",
          cancelledAt: now,
          cancellationReason: reason,
          cancelledBy: actor.id,
        },
      });
      const recipients = await this.recordCancellation(tx, booking, currentActor, reason);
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
      throw new AppException(403, ErrorCode.FORBIDDEN, "Students can only view their own bookings");
    }
    const from = query.from ? parseInstant(query.from) : undefined;
    const to = query.to ? parseInstant(query.to) : undefined;
    if (from && to && from >= to)
      throw new AppException(400, ErrorCode.VALIDATION_ERROR, "from must be earlier than to");
    const now = this.clock.now();
    const periods: Record<BookingQueryDto["period"], Prisma.BookingWhereInput> = {
      all: {},
      upcoming: { startsAt: { gt: now } },
      past: { endsAt: { lte: now } },
      current: { startsAt: { lte: now }, endsAt: { gt: now } },
      active: { endsAt: { gt: now } },
      activity: {
        OR: [
          { createdAt: { gte: from, lt: to } },
          { reviewedAt: { gte: from, lt: to } },
          { cancelledAt: { gte: from, lt: to } },
          { status: "confirmed", endsAt: { gte: from, lt: to } },
        ],
      },
    };
    const where: Prisma.BookingWhereInput = {
      userId: actor.role === "ADMIN" ? query.userId : actor.id,
      roomId: query.roomId,
      roomType: query.type,
      status: query.status ?? (query.statuses ? { in: query.statuses } : undefined),
      AND: [periods[query.period], ...(query.period === "activity" ? [] : [{ startsAt: { gte: from, lt: to } }])],
    };
    const [items, total] = await this.prisma.$transaction(
      [
        this.prisma.booking.findMany({
          where,
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
          orderBy: [{ startsAt: query.order }, { id: "asc" }],
          include: { room: { include: { files: roomPhoto } }, user: { select: { name: true, email: true } } },
        }),
        this.prisma.booking.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      items: items.map((booking) => ({ ...booking, room: this.rooms.withPhoto(booking.room) })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(id: string, actor: AuthenticatedUser) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, ...(actor.role === "ADMIN" ? {} : { userId: actor.id }) },
      include: { room: { include: { files: roomPhoto } }, user: { select: { name: true, email: true } } },
    });
    if (!booking) throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
    return { ...booking, room: this.rooms.withPhoto(booking.room) };
  }

  policy() {
    return bookingPolicy(this.clock.now());
  }

  async usage(actor: AuthenticatedUser, requestedUserId?: string) {
    const studentId = requestedUserId ?? actor.id;
    if (studentId !== actor.id && actor.role !== "ADMIN")
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Students can only view their own booking limits",
      );
    const user = await this.prisma.user.findUnique({
      where: { id: studentId },
    });
    if (!user || user.role !== "STUDENT")
      throw new AppException(404, ErrorCode.NOT_FOUND, "Student not found");
    const now = this.clock.now();
    const bookings = await quotaWeekBookings(this.prisma, studentId, now);
    return { userId: studentId, ...studentUsage(bookings, now) };
  }

  async availability(
    roomId: string,
    date: string,
    actor: AuthenticatedUser,
    requestedUserId?: string,
  ) {
    const room = await this.rooms.findVisibleRoom(roomId, actor.role);
    const now = this.clock.now();
    const candidates = hourlySlots(date, now, room.type).filter((slot) =>
      withinRoomHours(room, new Date(slot.startsAt), new Date(slot.endsAt)));
    let studentId = actor.role === "STUDENT" ? actor.id : requestedUserId;
    if (actor.role !== "ADMIN" && requestedUserId && requestedUserId !== actor.id) {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Students can only view their own booking limits",
      );
    }
    if (studentId) {
      const student = await this.prisma.user.findUnique({
        where: { id: studentId },
      });
      if (!student || student.role !== "STUDENT" || student.status !== "APPROVED") {
        throw new AppException(404, ErrorCode.NOT_FOUND, "Approved student not found");
      }
    }
    const { roomBookings, quotaBookings, studentBookings } = await this.prisma.$transaction(
      (tx) => this.readAvailability(tx, roomId, date, studentId, now),
      { isolationLevel: "RepeatableRead" },
    );
    const policy = bookingPolicy(now);
    const limitReason = candidates.length
      ? quotaReason(quotaBookings, room.type, new Date(candidates[0].startsAt))
      : null;
    return {
      roomId,
      date,
      timezone: CAMPUS_TIMEZONE,
      roomActive: room.active,
      durationMinutes: policy.durationMinutes[room.type],
      week: policy.week,
      withinBookingWeek: date >= policy.week.startsOn && date <= policy.week.endsOn,
      userId: studentId ?? null,
      usage: studentId ? { userId: studentId, ...studentUsage(quotaBookings, now) } : null,
      slots: candidates.map((slot) => {
        const startsAt = new Date(slot.startsAt),
          endsAt = new Date(slot.endsAt);
        const places = remainingPlaces(room, roomBookings, startsAt, endsAt);
        const occupied = places === 0;
        const available = room.active && !occupied;
        let reason: string | null = null;
        if (!room.active) reason = ErrorCode.ROOM_INACTIVE;
        else if (occupied) reason = ErrorCode.SLOT_UNAVAILABLE;
        if (!reason && !studentId) reason = "ADMIN_CANNOT_BOOK";
        if (!reason) reason = limitReason;
        if (
          !reason &&
          studentBookings.some((booking) => booking.startsAt < endsAt && booking.endsAt > startsAt)
        ) {
          reason = ErrorCode.STUDENT_BOOKING_OVERLAP;
        }
        return {
          ...slot,
          remainingPlaces: room.active ? places : 0,
          available,
          bookable: reason === null,
          reason,
        };
      }),
    };
  }

  async availabilityForApiKey(apiKeyId: string, roomId: string, date: string) {
    return this.availability(roomId, date, await this.studentForKey(apiKeyId));
  }

  async usageForApiKey(apiKeyId: string) {
    return this.usage(await this.studentForKey(apiKeyId));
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

  async createForApiKey(apiKeyId: string, dto: PublicCreateBookingDto): Promise<PublicBooking> {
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

  private async lockBookingStudent(
    tx: Prisma.TransactionClient,
    userId: string,
    apiKeyId?: string,
  ) {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "STUDENT" || user.status !== "APPROVED") {
      throw new AppException(403, ErrorCode.FORBIDDEN, "Only approved students can reserve a room");
    }
    if (apiKeyId) await this.assertKeyOwner(tx, apiKeyId, userId);
    return user;
  }

  private async lockBookingRoom(tx: Prisma.TransactionClient, roomId: string) {
    await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${roomId} FOR UPDATE`;
    const room = await tx.room.findUnique({ where: { id: roomId, deletedAt: null } });
    if (!room) throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    if (!room.active)
      throw new AppException(409, ErrorCode.ROOM_INACTIVE, "This room is not accepting bookings");
    return room;
  }

  private async checkRequestAvailability(
    tx: Prisma.TransactionClient,
    userId: string,
    room: Room,
    period: BookingPeriod,
  ) {
    const { startsAt, endsAt } = period;
    if (!withinRoomHours(room, startsAt, endsAt))
      throw new AppException(409, ErrorCode.ROOM_CLOSED, "This booking is outside the room opening hours");
    const personalOverlap = await tx.booking.findFirst({
      where: {
        userId,
        status: "confirmed",
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    });
    if (personalOverlap)
      throw new AppException(
        409,
        ErrorCode.STUDENT_BOOKING_OVERLAP,
        "You already have a booking during this period",
      );
    const reservations = await tx.booking.findMany({
      where: {
        roomId: room.id,
        status: "confirmed",
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { startsAt: true, endsAt: true },
    });
    if (remainingPlaces(room, reservations, startsAt, endsAt) === 0) {
      throw new AppException(409, ErrorCode.SLOT_UNAVAILABLE, "No places remain for this period");
    }
    const duplicate = await tx.booking.findFirst({
      where: { userId, roomId: room.id, startsAt, status: "pending" },
      select: { id: true },
    });
    if (duplicate)
      throw new AppException(
        409,
        ErrorCode.BOOKING_REQUEST_EXISTS,
        "You already have a pending request for this room and time",
      );
  }

  private async recordRequest(
    tx: Prisma.TransactionClient,
    booking: Booking,
    user: User,
    room: Room,
  ) {
    const { startsAt, endsAt } = booking;
    const target: NotificationDetails = {
      type: "booking.requested",
      targetType: "booking",
      targetId: booking.id,
      data: { roomName: room.name, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() },
    };
    await recordAudit(tx, {
      actorId: user.id,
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
      user.id,
      "Booking request sent",
      `Your request for ${room.name} is waiting for administrator approval.`,
      target,
    );
    return this.notifications.notifyAdmins(
      tx,
      "Booking request to review",
      `${user.name} requested ${room.name}. Approve or reject this request.`,
      { ...target, data: { ...target.data, userName: user.name } },
    );
  }

  private async lockCancellation(
    tx: Prisma.TransactionClient,
    id: string,
    actorId: string,
    apiKeyId?: string,
  ) {
    const initial = await tx.booking.findUnique({ where: { id } });
    if (!initial) throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
    if (initial.userId)
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${initial.userId} FOR NO KEY UPDATE`;
    const currentActor = await tx.user.findUnique({
      where: { id: actorId },
    });
    if (!currentActor || currentActor.status !== "APPROVED") {
      throw new AppException(403, ErrorCode.FORBIDDEN, "An approved account is required");
    }
    if (apiKeyId && currentActor.role !== "STUDENT") {
      throw new AppException(403, ErrorCode.FORBIDDEN, "An approved student account is required");
    }
    if (apiKeyId) await this.assertKeyOwner(tx, apiKeyId, actorId);
    await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
    const booking = await tx.booking.findUnique({
      where: { id },
      include: { room: true },
    });
    if (
      !booking ||
      (currentActor.role !== "ADMIN" && booking.userId !== actorId) ||
      (apiKeyId && booking.apiKeyId !== apiKeyId)
    ) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
    }
    return { booking, actor: currentActor };
  }

  private async recordCancellation(
    tx: Prisma.TransactionClient,
    booking: BookingWithRoom,
    actor: User,
    reason: string,
  ) {
    const id = booking.id;
    const late = reason === "student.cancelled_late";
    const target: NotificationDetails = {
      type: "booking.cancelled",
      targetType: "booking",
      targetId: id,
      data: { roomName: booking.room.name, reason },
    };
    let message = `Your booking for ${booking.room.name} was cancelled.`;
    if (late) {
      message += " You cannot make new bookings on that campus day";
      message += " because you cancelled within 30 minutes of the start.";
    }
    if (booking.userId)
      await this.notifications.createInTransaction(
        tx,
        booking.userId,
        "Booking cancelled",
        message,
        target,
      );
    const recipients = await this.notifications.notifyAdmins(
      tx,
      "Booking cancelled",
      `A booking for ${booking.room.name} was cancelled.`,
      target,
      actor.role === "ADMIN" ? actor.id : undefined,
    );
    await recordAudit(tx, {
      actorId: actor.id,
      action: "booking.cancelled",
      targetType: "booking",
      targetId: id,
      before: { status: booking.status },
      after: { status: "cancelled", reason },
    });
    return recipients;
  }

  private async readAvailability(
    tx: Prisma.TransactionClient,
    roomId: string,
    date: string,
    studentId: string | undefined,
    now: Date,
  ) {
    const startOfDay = campusMidnight(date);
    const endOfDay = campusMidnight(addDays(date, 1));
    const period = { startsAt: { lt: endOfDay }, endsAt: { gt: startOfDay } };
    const roomBookings = await tx.booking.findMany({
      where: { roomId, status: "confirmed", ...period },
      select: { startsAt: true, endsAt: true },
    });
    const quotaBookings = studentId ? await quotaWeekBookings(tx, studentId, now) : [];
    const studentBookings = studentId
      ? await tx.booking.findMany({
          where: { userId: studentId, status: "confirmed", ...period },
          select: { startsAt: true, endsAt: true },
        })
      : [];
    return { roomBookings, quotaBookings, studentBookings };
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

  private async assertKeyOwner(tx: Prisma.TransactionClient, apiKeyId: string, userId: string) {
    await tx.$queryRaw`SELECT "id" FROM "ApiKey" WHERE "id" = ${apiKeyId} FOR UPDATE`;
    const key = await tx.apiKey.findUnique({ where: { id: apiKeyId } });
    if (
      !key ||
      key.userId !== userId ||
      key.revokedAt ||
      (key.expiresAt && key.expiresAt <= this.clock.now()) ||
      !key.scopes.includes("bookings:write")
    ) {
      throw new AppException(401, ErrorCode.API_KEY_INVALID, "Invalid or inactive booking key");
    }
  }

  private isBookingConflict(error: unknown): boolean {
    if (!(error instanceof Error)) return false;
    if (error.message.includes("Booking_confirmed_student_period_excl")) {
      throw new AppException(
        409,
        ErrorCode.STUDENT_BOOKING_OVERLAP,
        "You already have a booking during this period",
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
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
