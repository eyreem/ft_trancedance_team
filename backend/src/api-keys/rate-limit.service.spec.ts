import {
  ApiKeyRateLimitService,
  DEFAULT_API_KEY_RATE_LIMIT,
  DEFAULT_API_KEY_RATE_WINDOW_MS,
} from './rate-limit.service.js';

describe('ApiKeyRateLimitService', () => {
  it('limits each API key independently', async () => {
    const service = new ApiKeyRateLimitService();
    const now = 1_000;

    for (let request = 0; request < DEFAULT_API_KEY_RATE_LIMIT; request += 1) {
      expect((await service.consume('key-a', now)).exceeded).toBe(false);
    }
    expect((await service.consume('key-a', now)).exceeded).toBe(true);
    expect((await service.consume('key-b', now)).exceeded).toBe(false);
  });

  it('allows requests again after the fixed window expires', async () => {
    const service = new ApiKeyRateLimitService();
    const now = 1_000;

    for (let request = 0; request < DEFAULT_API_KEY_RATE_LIMIT; request += 1) {
      await service.consume('key-a', now);
    }

    const reset = await service.consume(
      'key-a',
      now + DEFAULT_API_KEY_RATE_WINDOW_MS,
    );
    expect(reset.exceeded).toBe(false);
    expect(reset.remaining).toBe(DEFAULT_API_KEY_RATE_LIMIT - 1);
    expect(reset.retryAfterSeconds).toBe(60);
  });
});
