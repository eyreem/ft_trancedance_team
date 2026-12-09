import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { RateLimitBucketService } from '../common/rate-limit-bucket.service.js';

const DEFAULT_LOGIN_FAILURE_LIMIT = 5;
const DEFAULT_LOGIN_FAILURE_WINDOW_MS = 60 * 1000;
const DEFAULT_LOGIN_IP_RATE_LIMIT = 20;
const DEFAULT_LOGIN_IP_RATE_WINDOW_MS = 60 * 1000;

@Injectable()
export class LoginRateLimitService {
  constructor(private readonly rateLimits: RateLimitBucketService) {}
  private readonly accountLimit = this.readPositiveInteger(
    process.env.LOGIN_FAILED_ATTEMPT_LIMIT,
    DEFAULT_LOGIN_FAILURE_LIMIT,
  );
  private readonly accountWindowMs = this.readPositiveInteger(
    process.env.LOGIN_FAILED_ATTEMPT_WINDOW_MS,
    DEFAULT_LOGIN_FAILURE_WINDOW_MS,
  );
  private readonly ipLimit = this.readPositiveInteger(
    process.env.LOGIN_IP_RATE_LIMIT,
    DEFAULT_LOGIN_IP_RATE_LIMIT,
  );
  private readonly ipWindowMs = this.readPositiveInteger(
    process.env.LOGIN_IP_RATE_WINDOW_MS,
    DEFAULT_LOGIN_IP_RATE_WINDOW_MS,
  );

  async assertAllowed(
    email: string,
    clientAddress: string,
    now = Date.now(),
  ): Promise<void> {
    const [accountLimit, ipLimit] = await Promise.all([
      this.rateLimits.consumeWithLockout(
        this.accountKey(email, clientAddress),
        this.accountLimit,
        this.accountWindowMs,
        now,
      ),
      this.rateLimits.consumeWithLockout(
        this.ipKey(clientAddress),
        this.ipLimit,
        this.ipWindowMs,
        now,
      ),
    ]);

    if (accountLimit.exceeded) {
      this.throwRateLimit(
        "Too many failed login attempts",
        accountLimit.retryAfterSeconds,
      );
    }
    if (ipLimit.exceeded) {
      this.throwRateLimit(
        "Too many login attempts from this IP",
        ipLimit.retryAfterSeconds,
      );
    }
  }

  async reset(email: string, clientAddress: string): Promise<void> {
    await this.rateLimits.reset(this.accountKey(email, clientAddress));
  }

  private throwRateLimit(reason: string, retryAfterSeconds: number): never {
    const wait =
      retryAfterSeconds >= 60
        ? `${Math.ceil(retryAfterSeconds / 60)} minute${retryAfterSeconds >= 120 ? "s" : ""}`
        : `${retryAfterSeconds} seconds`;
    throw new AppException(
      429,
      ErrorCode.RATE_LIMIT_EXCEEDED,
      `${reason}. Please wait ${wait} before trying again.`,
      [],
      retryAfterSeconds,
    );
  }

  private accountKey(email: string, clientAddress: string): string {
    const hash = createHash('sha256')
      .update(
        `${this.normalizeAddress(clientAddress)}\0${email.trim().toLowerCase()}`,
      )
      .digest('hex');
    return `login:account:${hash}`;
  }

  private ipKey(clientAddress: string): string {
    const address = createHash('sha256')
      .update(this.normalizeAddress(clientAddress))
      .digest('hex');
    return `login:ip:${address}`;
  }

  private normalizeAddress(clientAddress: string): string {
    return clientAddress.toLowerCase().replace(/^::ffff:/, '');
  }

  private readPositiveInteger(
    value: string | undefined,
    fallback: number,
  ): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
