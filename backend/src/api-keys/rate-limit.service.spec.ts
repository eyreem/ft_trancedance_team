import {
  ApiKeyRateLimitService,
  DEFAULT_API_KEY_RATE_LIMIT,
  DEFAULT_API_KEY_RATE_WINDOW_MS,
} from './rate-limit.service.js';

describe('ApiKeyRateLimitService', () => {
  it('limits each API key independently', () => {
    const service = new ApiKeyRateLimitService();
    const now = 1_000;

    for (let request = 0; request < DEFAULT_API_KEY_RATE_LIMIT; request += 1) {
      expect(service.consume('key-a', now).exceeded).toBe(false);
    }
    expect(service.consume('key-a', now).exceeded).toBe(true);
    expect(service.consume('key-b', now).exceeded).toBe(false);
  });

  it('allows requests again after the fixed window expires', () => {
    const service = new ApiKeyRateLimitService();
    const now = 1_000;

    for (let request = 0; request < DEFAULT_API_KEY_RATE_LIMIT; request += 1) {
      service.consume('key-a', now);
    }

    const reset = service.consume(
      'key-a',
      now + DEFAULT_API_KEY_RATE_WINDOW_MS,
    );
    expect(reset.exceeded).toBe(false);
    expect(reset.remaining).toBe(DEFAULT_API_KEY_RATE_LIMIT - 1);
    expect(reset.retryAfterSeconds).toBe(60);
  });
});
