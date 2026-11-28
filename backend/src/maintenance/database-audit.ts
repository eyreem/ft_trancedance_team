import { Prisma, type PrismaClient } from "@prisma/client";

export interface AuditCheck {
  code: string;
  description: string;
  affectedCount: number;
  sampleIds: string[];
}

export interface DatabaseAudit {
  version: 1;
  checkedAt: string;
  ok: boolean;
  roomsScanned: number;
  bookingsScanned: number;
  checks: AuditCheck[];
}

// These rules detect writes that bypassed M4's normal API validation.
// No account/session table, Nest application, or realtime module is loaded.
const rules = [
  {
    code: "ROOM_DETAILS",
    description:
      "Room name, location, or capacity is outside the accepted range",
    rows: Prisma.sql`
      SELECT "id" FROM "Room"
      WHERE char_length(btrim("name")) NOT BETWEEN 1 AND 120
         OR char_length(btrim("location")) NOT BETWEEN 1 AND 200
         OR "capacity" NOT BETWEEN 1 AND 1000`,
  },
  {
    code: "ROOM_EQUIPMENT",
    description:
      "Room equipment contains empty, oversized, repeated, or too many entries",
    rows: Prisma.sql`
      SELECT "id" FROM "Room"
      WHERE cardinality("equipment") > 20
         OR EXISTS (
           SELECT 1 FROM unnest("equipment") AS item
           WHERE item IS NULL OR char_length(btrim(item)) NOT BETWEEN 1 AND 50
         )
         OR EXISTS (
           SELECT 1 FROM unnest("equipment") AS item
           GROUP BY item HAVING count(*) > 1
         )`,
  },
  {
    code: "BOOKING_CANCELLATION",
    description: "Booking status and cancellation timestamp disagree",
    rows: Prisma.sql`
      SELECT "id" FROM "Booking"
      WHERE ("status" = 'confirmed' AND "cancelledAt" IS NOT NULL)
         OR ("status" = 'cancelled' AND "cancelledAt" IS NULL)`,
  },
  {
    code: "BOOKING_CREATION_WINDOW",
    description:
      "A new-policy booking starts before creation or outside its creation campus week",
    rows: Prisma.sql`
      SELECT "id" FROM "Booking" WHERE "policyVersion" >= 2 AND (
        "startsAt" <= "createdAt" OR
        "startsAt" AT TIME ZONE 'Africa/Casablanca' < date_trunc('week', "createdAt" AT TIME ZONE 'Africa/Casablanca') OR
        "startsAt" AT TIME ZONE 'Africa/Casablanca' >= date_trunc('week', "createdAt" AT TIME ZONE 'Africa/Casablanca') + INTERVAL '7 days'
      )`,
  },
  {
    code: "WEEKLY_BOOKING_LIMIT",
    description:
      "A student has more than three confirmed bookings of one type in a campus week containing new-policy bookings",
    rows: Prisma.sql`
      SELECT "userId" AS "id" FROM "Booking"
      WHERE "userId" IS NOT NULL AND status = 'confirmed'
      GROUP BY "userId", "roomType", date_trunc('week', "startsAt" AT TIME ZONE 'Africa/Casablanca')
      HAVING count(*) > 3 AND bool_or("policyVersion" >= 2)`,
  },
  {
    code: "DAILY_BOOKING_LIMIT",
    description:
      "A student has multiple confirmed bookings of one type on a campus day containing new-policy bookings",
    rows: Prisma.sql`
      SELECT "userId" AS "id" FROM "Booking"
      WHERE "userId" IS NOT NULL AND status = 'confirmed'
      GROUP BY "userId", "roomType", ("startsAt" AT TIME ZONE 'Africa/Casablanca')::date
      HAVING count(*) > 1 AND bool_or("policyVersion" >= 2)`,
  },
  {
    code: "ROOM_SETUP_INCOMPLETE",
    description:
      "Active legacy rooms need verified Wi-Fi and power-socket equipment before accepting new bookings",
    rows: Prisma.sql`SELECT id FROM "Room" WHERE active AND NOT equipment @> ARRAY['wifi','power']::text[]`,
  },
];

function count(value: string): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 0) {
    throw new Error("Audit count exceeds the supported range");
  }
  return result;
}

export async function auditDatabase(
  prisma: PrismaClient,
): Promise<DatabaseAudit> {
  return prisma.$transaction(
    async (tx) => {
      // PostgreSQL enforces read-only access, even when the caller has write rights.
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      const [summary] = await tx.$queryRaw<
        {
          checkedAt: Date;
          rooms: string;
          bookings: string;
        }[]
      >`
      SELECT CURRENT_TIMESTAMP AS "checkedAt",
        (SELECT count(*)::text FROM "Room") AS rooms,
        (SELECT count(*)::text FROM "Booking") AS bookings`;

      const checks: AuditCheck[] = [];
      for (const rule of rules) {
        // Count every finding in PostgreSQL; return at most ten deterministic IDs.
        const [result] = await tx.$queryRaw<
          { total: string; ids: string[] }[]
        >(Prisma.sql`
        WITH findings AS (${rule.rows})
        SELECT count(*)::text AS total,
          ARRAY(SELECT "id" FROM findings ORDER BY "id" LIMIT 10) AS ids
        FROM findings`);
        checks.push({
          code: rule.code,
          description: rule.description,
          affectedCount: count(result.total),
          sampleIds: result.ids,
        });
      }

      return {
        version: 1,
        checkedAt: summary.checkedAt.toISOString(),
        ok: checks.every((check) => check.affectedCount === 0),
        roomsScanned: count(summary.rooms),
        bookingsScanned: count(summary.bookings),
        checks,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      maxWait: 5000,
      timeout: 30000,
    },
  );
}
