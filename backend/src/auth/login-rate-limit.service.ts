import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AppException } from '../shared/errors/app.exception.js';
import { ErrorCode } from '../shared/errors/error-codes.js';
import {
  normalizeIpAddress,
  RateLimitBucketService,
  readPositiveInteger,
} from '../shared/rate-limiting/rate-limit-bucket.service.js';
import { normalizeEmail } from './dto/register.dto.js';

const DEFAULT_LOGIN_FAILURE_LIMIT = 5;
const DEFAULT_LOGIN_FAILURE_WINDOW_MS = 60 * 1000;
const DEFAULT_LOGIN_IP_RATE_LIMIT = 20;
const DEFAULT_LOGIN_IP_RATE_WINDOW_MS = 60 * 1000;

@Injectable()
export class LoginRateLimitService {
  constructor(private readonly rateLimits: RateLimitBucketService) {}
  private readonly accountLimit = readPositiveInteger(
    process.env.LOGIN_FAILED_ATTEMPT_LIMIT,
    DEFAULT_LOGIN_FAILURE_LIMIT,
  );
  private readonly accountWindowMs = readPositiveInteger(
    process.env.LOGIN_FAILED_ATTEMPT_WINDOW_MS,
    DEFAULT_LOGIN_FAILURE_WINDOW_MS,
  );
  private readonly ipLimit = readPositiveInteger(
    process.env.LOGIN_IP_RATE_LIMIT,
    DEFAULT_LOGIN_IP_RATE_LIMIT,
  );
  private readonly ipWindowMs = readPositiveInteger(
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
        `${normalizeIpAddress(clientAddress)}\0${normalizeEmail(email)}`,
      )
      .digest('hex');
    return `login:account:${hash}`;
  }

  private ipKey(clientAddress: string): string {
    const address = createHash('sha256')
      .update(normalizeIpAddress(clientAddress))
      .digest('hex');
    return `login:ip:${address}`;
  }
}
