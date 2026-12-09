import type { Prisma } from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service.js";

export async function cancelFutureUserBookings(
  transaction: Prisma.TransactionClient,
  userId: string,
  actorId: string,
  reason: "account.suspended" | "account.deleted",
  now: Date,
  notifications: NotificationsService,
) {
  const bookings = await transaction.$queryRaw<
    Array<{
      id: string;
      roomId: string;
      roomName: string;
      startsAt: Date;
      endsAt: Date;
    }>
  >`
    SELECT b."id", b."roomId", r."name" AS "roomName", b."startsAt", b."endsAt"
    FROM "Booking" b JOIN "Room" r ON r."id" = b."roomId"
    WHERE b."userId" = ${userId} AND b."status" = 'confirmed' AND b."startsAt" > ${now}
    ORDER BY b."id" FOR UPDATE OF b
  `;
  for (const booking of bookings) {
    await transaction.booking.update({
      where: { id: booking.id },
      data: {
        status: "cancelled",
        cancelledAt: now,
        cancellationReason: reason,
        cancelledBy: actorId,
      },
    });
    if (reason !== "account.deleted") {
      await notifications.createInTransaction(transaction, userId, {
        type: "booking.cancelled",
        data: {
          roomName: booking.roomName,
          reason,
          startsAt: booking.startsAt.toISOString(),
          endsAt: booking.endsAt.toISOString(),
        },
      });
    }
  }
  return bookings;
}
