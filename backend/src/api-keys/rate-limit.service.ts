import { Injectable } from '@nestjs/common';
import {
  RateLimitBucketService,
  type RateLimitResult,
} from '../common/rate-limit-bucket.service.js';

export const DEFAULT_API_KEY_RATE_LIMIT = 200;
export const DEFAULT_API_KEY_RATE_WINDOW_MS = 60_000;

@Injectable()
export class ApiKeyRateLimitService {
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(private readonly rateLimits: RateLimitBucketService) {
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
    return this.rateLimits.consume(
      `api:${apiKeyId}`,
      this.limit,
      this.windowMs,
      now,
    );
  }

  private readPositiveInteger(
    value: string | undefined,
    fallback: number,
  ): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
