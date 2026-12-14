import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma.service.js";
import { roomBookingCounts } from "../bookings/room-booking-counts.js";
import { Clock } from "../shared/time/clock.service.js";
import { campusWeek } from "../bookings/booking-time.js";
import {
  reportRange,
  type CampusQuery,
  type ReportRange,
} from "./analytics-report-query.js";

@Injectable()
export class AnalyticsService {
  constructor(private readonly db: PrismaService, private readonly clock: Clock) {}

  async campus(query: CampusQuery) {
    const { from, to } = reportRange(query, this.clock.now());
    const hours = (to.getTime() - from.getTime()) / 3_600_000;
    return this.db.$transaction(
      async (tx) => {
        const rooms = await tx.room.findMany({
          where: {
            id: query.roomId,
            // A deleted room only counts for the periods in which it was used.
            NOT: {
              deletedAt: { not: null },
              bookings: {
                none: { startsAt: { lt: to }, endsAt: { gt: from } },
              },
            },
            ...(query.type
              ? {
                  OR: [
                    { type: query.type },
                    {
                      bookings: {
                        some: {
                          roomType: query.type,
                          startsAt: { lt: to },
                          endsAt: { gt: from },
                        },
                      },
                    },
                  ],
                }
              : {}),
          },
          select: { id: true, name: true, type: true },
          orderBy: { id: "asc" },
        });
        const counts = new Map(
          (await roomBookingCounts(tx, from, to, query.type)).map((row) => [
            row.roomId,
            row,
          ]),
        );
        const selected = rooms.map((room) => room.id);
        // Union overlapping intervals before calculating occupied time, including bookings that began before the range.
        const occupied = await tx.$queryRaw<
          { roomId: string; hours: number }[]
        >`
        WITH ranges AS (
          SELECT "roomId", range_agg(tstzrange(greatest("startsAt", ${from}), least("endsAt", ${to}), '[)')) AS spans
          FROM "Booking" WHERE status = 'confirmed' AND "startsAt" < ${to} AND "endsAt" > ${from}
            AND "roomId" = ANY(${selected}::text[])
            AND (${query.type ?? null}::text IS NULL OR "roomType"::text = ${query.type ?? null}) GROUP BY "roomId"
        )
        SELECT "roomId", sum(extract(epoch FROM upper(span)-lower(span))/3600)::float8 AS hours
        FROM ranges, unnest(spans) AS span GROUP BY "roomId"`;
        const usage = new Map(occupied.map((row) => [row.roomId, row.hours]));
        const byRoom = rooms.map((room) => {
          const count = counts.get(room.id)!;
          const occupiedHours = usage.get(room.id) ?? 0;
          return {
            ...room,
            confirmed: Number(count.confirmed),
            cancelled: Number(count.cancelled),
            occupiedHours,
            utilization: occupiedHours / hours,
          };
        });
        const daily = await tx.$queryRaw<
          {
            date: string;
            bookings: number;
            confirmed: number;
            cancelled: number;
          }[]
        >`
        SELECT to_char("startsAt" AT TIME ZONE 'Africa/Casablanca', 'YYYY-MM-DD') AS date, count(*)::integer AS bookings,
          count(*) FILTER (WHERE status='confirmed')::integer AS confirmed,
          count(*) FILTER (WHERE status='cancelled')::integer AS cancelled
        FROM "Booking" WHERE status IN ('confirmed', 'cancelled') AND "startsAt" >= ${from} AND "startsAt" < ${to} AND "roomId" = ANY(${selected}::text[])
          AND (${query.type ?? null}::text IS NULL OR "roomType"::text = ${query.type ?? null})
        GROUP BY 1 ORDER BY 1`;
        const confirmed = byRoom.reduce((sum, row) => sum + row.confirmed, 0);
        const cancelled = byRoom.reduce((sum, row) => sum + row.cancelled, 0);
        const occupiedHours = byRoom.reduce(
          (sum, row) => sum + row.occupiedHours,
          0,
        );
        const bookings = confirmed + cancelled;
        return {
          from,
          to,
          bookings,
          confirmed,
          cancelled,
          cancellationRate: bookings ? cancelled / bookings : 0,
          occupiedHours,
          utilization: rooms.length
            ? occupiedHours / (rooms.length * hours)
            : 0,
          byRoom,
          daily,
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async activity(userId: string, query: ReportRange) {
    // By default the whole campus week, so bookings later this week are counted.
    const weekEnd = query.to ?? campusWeek(this.clock.now()).to.toISOString();
    const { from, to } = reportRange({ from: query.from, to: weekEnd }, this.clock.now());
    const where = { userId, startsAt: { gte: from, lt: to } };
    const [patterns, recent] = await this.db.$transaction(
      [
        this.db.$queryRaw<
          {
            type: string;
            confirmed: number;
            cancelled: number;
            completed: number;
            reservedHours: number;
          }[]
        >`
        SELECT b."roomType"::text AS type, count(*) FILTER (WHERE b.status='confirmed')::integer AS confirmed,
          count(*) FILTER (WHERE b.status='cancelled')::integer AS cancelled,
          count(*) FILTER (WHERE b.status='confirmed' AND b."endsAt" <= CURRENT_TIMESTAMP)::integer AS completed,
          coalesce(sum(extract(epoch FROM b."endsAt"-b."startsAt")/3600) FILTER (WHERE b.status='confirmed'),0)::float8 AS "reservedHours"
        FROM "Booking" b JOIN "Room" r ON r.id=b."roomId"
        WHERE b."userId"=${userId} AND b."startsAt">=${from} AND b."startsAt"<${to}
        GROUP BY b."roomType" ORDER BY b."roomType"`,
        this.db.booking.findMany({
          where,
          orderBy: [{ startsAt: "desc" }, { id: "asc" }],
          take: 10,
          select: {
            id: true,
            roomId: true,
            startsAt: true,
            endsAt: true,
            status: true,
            cancelledAt: true,
            room: { select: { name: true } },
          },
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const confirmed = patterns.reduce((sum, r) => sum + r.confirmed, 0);
    const cancelled = patterns.reduce((sum, r) => sum + r.cancelled, 0);
    const bookings = confirmed + cancelled;
    return {
      from,
      to,
      bookings,
      cancelled,
      cancellationRate: bookings ? cancelled / bookings : 0,
      patterns,
      recent,
    };
  }
}
