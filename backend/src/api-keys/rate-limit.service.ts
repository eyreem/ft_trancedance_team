import { Injectable } from '@nestjs/common';

export const DEFAULT_API_KEY_RATE_LIMIT = 100;
export const DEFAULT_API_KEY_RATE_WINDOW_MS = 60_000;

export type RateLimitResult = {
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
  private readonly windows = new Map<string, RateLimitWindow>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor() {
    this.limit = this.readPositiveInteger(
      process.env.PUBLIC_API_RATE_LIMIT,
      DEFAULT_API_KEY_RATE_LIMIT,
    );
    this.windowMs = this.readPositiveInteger(
      process.env.PUBLIC_API_RATE_WINDOW_MS,
      DEFAULT_API_KEY_RATE_WINDOW_MS,
    );
  }

  consume(apiKeyId: string, now = Date.now()): RateLimitResult {
    this.removeExpiredWindows(now);
    const current = this.windows.get(apiKeyId);
    const window =
      !current || now - current.startedAt >= this.windowMs
        ? { startedAt: now, count: 0 }
        : current;

    if (window.count >= this.limit) {
      return this.result(window, now, true);
    }

    window.count += 1;
    this.windows.set(apiKeyId, window);
    return this.result(window, now, false);
  }

  private removeExpiredWindows(now: number): void {
    for (const [apiKeyId, window] of this.windows) {
      if (now - window.startedAt >= this.windowMs) {
        this.windows.delete(apiKeyId);
      }
    }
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
