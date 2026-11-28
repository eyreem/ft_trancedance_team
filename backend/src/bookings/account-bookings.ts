import type { Prisma } from "@prisma/client";
import { NotificationsService } from "../notifications/notifications.service.js";
import { recordAudit } from "../common/audit-log.js";

export async function cancelFutureUserBookings(
  transaction: Prisma.TransactionClient,
  userId: string,
  actorId: string,
  reason: "account.suspended" | "account.deleted",
  now: Date,
  notifications: NotificationsService,
) {
  const bookings = await transaction.$queryRaw<
    Array<{ id: string; roomId: string; roomName: string }>
  >`
    SELECT b."id", b."roomId", r."name" AS "roomName"
    FROM "Booking" b JOIN "Room" r ON r."id" = b."roomId"
    WHERE b."userId" = ${userId} AND b."status" IN ('confirmed', 'pending') AND b."startsAt" > ${now}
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
      await notifications.createInTransaction(
        transaction,
        userId,
        "Booking cancelled",
        "Your future booking was cancelled because your account was suspended.",
        {
          type: "booking.cancelled",
          targetType: "booking",
          targetId: booking.id,
          data: { roomName: booking.roomName, reason },
        },
      );
    }
    await recordAudit(transaction, {
      actorId,
      action: "booking.cancelled",
      targetType: "booking",
      targetId: booking.id,
      after: { roomId: booking.roomId, status: "cancelled", reason },
    });
  }
  return bookings;
}
