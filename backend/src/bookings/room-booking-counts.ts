import type { PrismaClient } from "@prisma/client";

interface RoomBookingCount {
  roomId: string;
  confirmed: bigint;
  cancelled: bigint;
}

/** Count bookings by their start instant in the half-open interval [from, to). */
export async function roomBookingCounts(
  db: Pick<PrismaClient, "$queryRaw">,
  from: Date,
  to: Date,
  type?: "meeting" | "study",
) {
  if (!(from < to))
    throw new RangeError("Expected a valid, increasing date range");
  return db.$queryRaw<RoomBookingCount[]>`
    SELECT r.id AS "roomId",
           COUNT(b.id) FILTER (WHERE b.status = 'confirmed') AS confirmed,
           COUNT(b.id) FILTER (WHERE b.status = 'cancelled') AS cancelled
    FROM "Room" r
    LEFT JOIN "Booking" b ON b."roomId" = r.id
      AND b."startsAt" >= ${from} AND b."startsAt" < ${to}
      AND (${type ?? null}::text IS NULL OR b."roomType"::text = ${type ?? null})
    GROUP BY r.id
    ORDER BY r.id
  `;
}
