import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import type { PrismaService } from '../prisma.service.js';

export const DEFAULT_LOGIN_FAILURE_LIMIT = 5;
export const DEFAULT_LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;

type FailureWindow = { failures: number; expiresAt: number };

@Injectable()
export class LoginRateLimitService {
  private readonly windows = new Map<string, FailureWindow>();
  constructor(private readonly prisma?: PrismaService) {}
  private readonly limit = this.readPositiveInteger(
    process.env.LOGIN_FAILED_ATTEMPT_LIMIT,
    DEFAULT_LOGIN_FAILURE_LIMIT,
  );
  private readonly windowMs = this.readPositiveInteger(
    process.env.LOGIN_FAILED_ATTEMPT_WINDOW_MS,
    DEFAULT_LOGIN_FAILURE_WINDOW_MS,
  );

  async assertAllowed(email: string, clientAddress: string, now = Date.now()): Promise<void> {
    const key = this.key(email, clientAddress);
    if (this.prisma) {
      const bucket = `login:${key}`;
      const rows = await this.prisma.$queryRaw<Array<{ count: number }>>`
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
        RETURNING "count"
      `;
      if (rows[0]?.count > this.limit) this.throwRateLimit();
      return;
    }
    const window = this.windows.get(key);
    if (!window || window.expiresAt <= now) {
      this.windows.delete(key);
      return;
    }
    if (window.failures >= this.limit) {
      this.throwRateLimit();
    }
  }

  recordFailure(email: string, clientAddress: string, now = Date.now()): void {
    if (this.prisma) return;
    this.removeExpired(now);
    const key = this.key(email, clientAddress);
    const current = this.windows.get(key);
    if (!current || current.expiresAt <= now) {
      this.windows.set(key, { failures: 1, expiresAt: now + this.windowMs });
    } else {
      current.failures += 1;
    }
    // Bound memory use if many distinct email/IP pairs are submitted.
    while (this.windows.size > 10_000) {
      const oldestKey = this.windows.keys().next().value;
      if (oldestKey === undefined) break;
      this.windows.delete(oldestKey);
    }
  }

  async reset(email: string, clientAddress: string): Promise<void> {
    if (this.prisma) {
      await this.prisma.rateLimitBucket.deleteMany({ where: { key: `login:${this.key(email, clientAddress)}` } });
      return;
    }
    this.windows.delete(this.key(email, clientAddress));
  }

  private throwRateLimit(): never {
    throw new AppException(429, ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many failed login attempts. Try again later.');
  }

  private key(email: string, clientAddress: string): string {
    return createHash('sha256')
      .update(`${clientAddress}\0${email}`)
      .digest('hex');
  }

  private removeExpired(now: number): void {
    for (const [key, window] of this.windows) {
      if (window.expiresAt <= now) this.windows.delete(key);
    }
  }

  private readPositiveInteger(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
