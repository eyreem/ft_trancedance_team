import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service.js";

export type RateLimitResult = {
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  exceeded: boolean;
};

export function readPositiveInteger(
  value: string | undefined,
  fallback: number,
): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function normalizeIpAddress(address: string): string {
  return address.toLowerCase().replace(/^::ffff:/, "");
}

@Injectable()
export class RateLimitBucketService {
  constructor(private readonly prisma: PrismaService) {}

  async consume(
    key: string,
    limit: number,
    windowMs: number,
    now = Date.now(),
  ): Promise<RateLimitResult> {
    return this.consumeBucket(key, limit, windowMs, now, false);
  }

  async consumeWithLockout(
    key: string,
    limit: number,
    windowMs: number,
    now = Date.now(),
  ): Promise<RateLimitResult> {
    return this.consumeBucket(key, limit, windowMs, now, true);
  }

  private async consumeBucket(
    key: string,
    limit: number,
    windowMs: number,
    now: number,
    restartWindowWhenLimitReached: boolean,
  ): Promise<RateLimitResult> {
    const rows = await this.prisma.$queryRaw<
      Array<{ startedAt: Date; count: number }>
    >`
      INSERT INTO "RateLimitBucket" ("key", "startedAt", "count", "updatedAt")
      VALUES (${key}, ${new Date(now)}, 1, NOW())
      ON CONFLICT ("key") DO UPDATE SET
        "startedAt" = CASE
          WHEN "RateLimitBucket"."startedAt" <= ${new Date(now - windowMs)}
          THEN ${new Date(now)}
          WHEN ${restartWindowWhenLimitReached}
            AND "RateLimitBucket"."count" = ${limit}
          THEN ${new Date(now)}
          ELSE "RateLimitBucket"."startedAt" END,
        "count" = CASE
          WHEN "RateLimitBucket"."startedAt" <= ${new Date(now - windowMs)}
          THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "updatedAt" = NOW()
      RETURNING "startedAt", "count"
    `;
    const row = rows[0];
    if (!row) {
      return {
        limit,
        remaining: 0,
        retryAfterSeconds: 1,
        exceeded: true,
      };
    }

    return {
      limit,
      remaining: Math.max(limit - row.count, 0),
      retryAfterSeconds: Math.max(
        Math.ceil((row.startedAt.getTime() + windowMs - now) / 1000),
        1,
      ),
      exceeded: row.count > limit,
    };
  }

  async reset(key: string): Promise<void> {
    await this.prisma.rateLimitBucket.deleteMany({ where: { key } });
  }
}
