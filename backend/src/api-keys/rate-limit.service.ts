import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../prisma.service.js';

export const DEFAULT_API_KEY_RATE_LIMIT = 100;
export const DEFAULT_API_KEY_RATE_WINDOW_MS = 60_000;

type RateLimitResult = {
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  exceeded: boolean;
};

type RateLimitWindow = {
  startedAt: number;
  count: number;
};

@Injectable()
export class ApiKeyRateLimitService {
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(private readonly prisma: PrismaService) {
    this.limit = this.readPositiveInteger(
      process.env.PUBLIC_API_RATE_LIMIT,
      DEFAULT_API_KEY_RATE_LIMIT,
    );
    this.windowMs = this.readPositiveInteger(
      process.env.PUBLIC_API_RATE_WINDOW_MS,
      DEFAULT_API_KEY_RATE_WINDOW_MS,
    );
  }

  async consume(apiKeyId: string, now = Date.now()): Promise<RateLimitResult> {
    const bucket = `api:${apiKeyId}`;
    const rows = await this.prisma.$queryRaw<Array<{ startedAt: Date; count: number }>>`
      INSERT INTO "RateLimitBucket" ("key", "startedAt", "count", "updatedAt")
      VALUES (${bucket}, ${new Date(now)}, 1, NOW())
      ON CONFLICT ("key") DO UPDATE SET
        "startedAt" = CASE
          WHEN "RateLimitBucket"."startedAt" <= ${new Date(now - this.windowMs)}
          THEN ${new Date(now)} ELSE "RateLimitBucket"."startedAt" END,
        "count" = CASE
          WHEN "RateLimitBucket"."startedAt" <= ${new Date(now - this.windowMs)}
          THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "updatedAt" = NOW()
      RETURNING "startedAt", "count"
    `;
    const row = rows[0];
    if (!row) return { limit: this.limit, remaining: 0, retryAfterSeconds: 1, exceeded: true };
    return this.result({ startedAt: row.startedAt.getTime(), count: row.count }, now, row.count > this.limit);
  }

  private result(
    window: RateLimitWindow,
    now: number,
    exceeded: boolean,
  ): RateLimitResult {
    const remaining = Math.max(this.limit - window.count, 0);
    const retryAfterSeconds = Math.max(
      Math.ceil((window.startedAt + this.windowMs - now) / 1000),
      1,
    );
    return {
      limit: this.limit,
      remaining,
      retryAfterSeconds,
      exceeded,
    };
  }

  private readPositiveInteger(
    value: string | undefined,
    fallback: number,
  ): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
