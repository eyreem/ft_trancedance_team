import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Prisma, type Booking } from "@prisma/client";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { Clock } from "./clock.service.js";
import { CampusChanges } from "./campus-changes.js";
import { bookingInterval, withinRoomHours } from "./booking-time.js";
import { assertQuota, quotaWeekBookings, remainingPlaces } from "./booking-policy.js";

type ReviewRequest = Booking & { room: { name: string } };

@Injectable()
export class BookingReviewService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BookingReviewService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly db: PrismaService,
    private readonly clock: Clock,
    private readonly notifications: NotificationsService,
    private readonly events: CampusChanges,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.expire().catch((error: unknown) =>
        this.logger.error("Booking request expiry failed", error),
      );
    }, 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async approve(id: string, actorId: string) {
    try {
      const result = await this.db.$transaction(
        async (tx) => {
          const request = await this.lockedRequest(tx, id);
          await this.assertAdmin(tx, actorId);
          if (request.status === "confirmed")
            return { booking: request, changed: [], recipients: [] };
          this.assertPending(request);
          const { student, room, reservations, now } = await this.validateApproval(tx, request);

          const booking = await tx.booking.update({
            where: { id },
            data: { status: "confirmed", reviewedAt: now, reviewedBy: actorId, reviewReason: null },
            include: { room: { select: { name: true } } },
          });
          await this.recordApproval(tx, booking, student.id, actorId);

          const competing = await tx.booking.findMany({
            where: {
              status: "pending",
              id: { not: id },
              startsAt: { lt: booking.endsAt },
              endsAt: { gt: booking.startsAt },
              OR: [{ roomId: room.id }, { userId: student.id }],
            },
            include: { room: { select: { name: true } } },
            orderBy: { id: "asc" },
          });
          const unavailable = competing.filter(
            (candidate) =>
              candidate.userId === student.id ||
              remainingPlaces(
                room,
                [...reservations, booking],
                candidate.startsAt,
                candidate.endsAt,
              ) === 0,
          );
          const rejected = await this.rejectRequests(tx, unavailable, "slot.approved", actorId);
          const recipients = await this.notifications.notifyAdmins(
            tx,
            "Booking approved",
            `${student.name}'s request for ${room.name} was approved.`,
            {
              type: "booking.confirmed",
              targetType: "booking",
              targetId: id,
              data: {
                roomName: room.name,
                userName: student.name,
                rejectedRequests: rejected.length,
              },
            },
            actorId,
          );
          return { booking, changed: [booking, ...rejected], recipients };
        },
        { maxWait: 10_000, timeout: 15_000 },
      );
      this.publish(result.changed, result.recipients);
      return result.booking;
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes("23P01") ||
          error.message.includes("Booking_confirmed_") ||
          (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"))
      )
        throw new AppException(
          409,
          ErrorCode.SLOT_UNAVAILABLE,
          "Another booking already occupies this period",
        );
      throw error;
    }
  }

  async reject(id: string, actorId: string) {
    const result = await this.db.$transaction(async (tx) => {
      const request = await this.lockedRequest(tx, id);
      await this.assertAdmin(tx, actorId);
      if (request.status === "rejected") return { booking: request, changed: [], recipients: [] };
      this.assertPending(request);
      const changed = await this.rejectRequests(tx, [request], "admin.rejected", actorId);
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "Booking request rejected",
        `The request for ${request.room.name} was rejected.`,
        {
          type: "booking.rejected",
          targetType: "booking",
          targetId: id,
          data: { roomName: request.room.name },
        },
        actorId,
      );
      return { booking: changed[0], changed, recipients };
    });
    this.publish(result.changed, result.recipients);
    return result.booking;
  }

  async expire() {
    const result = await this.db.$transaction(async (tx) => {
      const requests = await tx.booking.findMany({
        where: { status: "pending", startsAt: { lte: this.clock.now() } },
        include: { room: { select: { name: true } } },
        orderBy: { id: "asc" },
        take: 100,
      });
      const changed = await this.rejectRequests(tx, requests, "request.expired");
      const recipients = changed.length
        ? await this.notifications.notifyAdmins(
            tx,
            "Booking requests expired",
            `${changed.length} requests expired without approval.`,
            {
              type: "booking.expired",
              targetType: "booking",
              data: { count: changed.length },
            },
          )
        : [];
      return { changed, recipients };
    });
    this.publish(result.changed, result.recipients);
    return result.changed.length;
  }

  private async validateApproval(tx: Prisma.TransactionClient, request: ReviewRequest) {
    if (!request.userId)
      throw new AppException(
        403,
        ErrorCode.STUDENT_IDENTITY_REQUIRED,
        "This request has no student account",
      );
    const student = await tx.user.findUnique({ where: { id: request.userId } });
    if (!student || student.role !== "STUDENT" || student.status !== "APPROVED")
      throw new AppException(403, ErrorCode.FORBIDDEN, "An approved student is required");
    const room = await tx.room.findUnique({ where: { id: request.roomId } });
    if (!room?.active)
      throw new AppException(409, ErrorCode.ROOM_INACTIVE, "This room is not accepting bookings");
    const now = this.clock.now();
    const interval = bookingInterval(request.startsAt.toISOString(), room.type, now);
    if (!withinRoomHours(room, request.startsAt, request.endsAt))
      throw new AppException(409, ErrorCode.ROOM_CLOSED, "This booking is outside the room opening hours");
    if (room.type !== request.roomType || interval.endsAt.getTime() !== request.endsAt.getTime())
      throw new AppException(
        409,
        ErrorCode.ROOM_TYPE_CONFLICT,
        "The room type changed after this request",
      );
    assertQuota(await quotaWeekBookings(tx, student.id, now), room.type, request.startsAt);
    const overlap = {
      status: "confirmed" as const,
      startsAt: { lt: request.endsAt },
      endsAt: { gt: request.startsAt },
    };
    if (await tx.booking.findFirst({ where: { ...overlap, userId: student.id } }))
      throw new AppException(
        409,
        ErrorCode.STUDENT_BOOKING_OVERLAP,
        "This student already has a booking during this period",
      );
    const reservations = await tx.booking.findMany({
      where: { ...overlap, roomId: room.id },
      select: { startsAt: true, endsAt: true },
    });
    if (remainingPlaces(room, reservations, request.startsAt, request.endsAt) === 0)
      throw new AppException(409, ErrorCode.SLOT_UNAVAILABLE, "No places remain for this period");
    return { student, room, reservations, now };
  }

  private async recordApproval(
    tx: Prisma.TransactionClient,
    booking: ReviewRequest,
    studentId: string,
    actorId: string,
  ) {
    await this.notifications.createInTransaction(
      tx,
      studentId,
      "Booking approved",
      `Your request for ${booking.room.name} was approved.`,
      {
        type: "booking.confirmed",
        targetType: "booking",
        targetId: booking.id,
        data: {
          roomName: booking.room.name,
          startsAt: booking.startsAt.toISOString(),
          endsAt: booking.endsAt.toISOString(),
        },
      },
    );
    await recordAudit(tx, {
      actorId,
      action: "booking.approved",
      targetType: "booking",
      targetId: booking.id,
      before: { status: "pending" },
      after: { status: "confirmed" },
    });
  }

  private async lockedRequest(tx: Prisma.TransactionClient, id: string) {
    const initial = await tx.booking.findUnique({ where: { id } });
    if (!initial) throw new AppException(404, ErrorCode.NOT_FOUND, "Booking request not found");
    if (initial.userId)
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${initial.userId} FOR NO KEY UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${initial.roomId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE`;
    const request = await tx.booking.findUnique({
      where: { id },
      include: { room: { select: { name: true } } },
    });
    if (!request) throw new AppException(404, ErrorCode.NOT_FOUND, "Booking request not found");
    return request;
  }

  private async assertAdmin(tx: Prisma.TransactionClient, actorId: string) {
    const actor = await tx.user.findUnique({ where: { id: actorId } });
    if (!actor || actor.role !== "ADMIN" || actor.status !== "APPROVED")
      throw new AppException(403, ErrorCode.FORBIDDEN, "An approved administrator is required");
  }

  private assertPending(request: Booking) {
    if (request.status !== "pending")
      throw new AppException(
        409,
        ErrorCode.BOOKING_REQUEST_NOT_PENDING,
        "This booking request has already been reviewed",
      );
  }

  private async rejectRequests(
    tx: Prisma.TransactionClient,
    requests: ReviewRequest[],
    reason: string,
    actorId?: string,
  ) {
    const changed: ReviewRequest[] = [];
    const now = this.clock.now();
    for (const request of requests) {
      let message = `An administrator rejected your request for ${request.room.name}.`;
      if (reason === "request.expired")
        message = `Your request for ${request.room.name} expired before approval.`;
      if (reason === "slot.approved")
        message = `Another booking was approved during the time requested for ${request.room.name}.`;
      const result = await tx.booking.updateMany({
        where: { id: request.id, status: "pending" },
        data: {
          status: "rejected",
          reviewedAt: now,
          reviewedBy: actorId ?? null,
          reviewReason: reason,
        },
      });
      if (!result.count) continue;
      if (request.userId)
        await this.notifications.createInTransaction(
          tx,
          request.userId,
          "Booking request not approved",
          message,
          {
            type: "booking.rejected",
            targetType: "booking",
            targetId: request.id,
            data: {
              roomName: request.room.name,
              reason,
              startsAt: request.startsAt.toISOString(),
              endsAt: request.endsAt.toISOString(),
            },
          },
        );
      await recordAudit(tx, {
        actorId,
        action: "booking.rejected",
        targetType: "booking",
        targetId: request.id,
        before: { status: "pending" },
        after: { status: "rejected", reason },
      });
      changed.push({
        ...request,
        status: "rejected",
        reviewedAt: now,
        reviewedBy: actorId ?? null,
        reviewReason: reason,
      });
    }
    return changed;
  }

  private publish(bookings: ReviewRequest[], recipients: string[]) {
    this.notifications.publishFor([
      ...recipients,
      ...bookings.flatMap((booking) => (booking.userId ? [booking.userId] : [])),
    ]);
    for (const booking of bookings)
      this.events.publish({
        kind: "booking.updated",
        bookingId: booking.id,
        roomId: booking.roomId,
        userId: booking.userId,
      });
  }
}
