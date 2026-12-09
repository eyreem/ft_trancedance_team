import {
  ApiKeyRateLimitService,
  DEFAULT_API_KEY_RATE_LIMIT,
  DEFAULT_API_KEY_RATE_WINDOW_MS,
} from './rate-limit.service.js';

describe('ApiKeyRateLimitService', () => {
  it('uses separate database buckets and rejects requests after the limit', async () => {
    const now = 1_000;
    const query = vi.fn()
      .mockResolvedValueOnce([{ startedAt: new Date(now), count: DEFAULT_API_KEY_RATE_LIMIT }])
      .mockResolvedValueOnce([{ startedAt: new Date(now), count: DEFAULT_API_KEY_RATE_LIMIT + 1 }])
      .mockResolvedValueOnce([{ startedAt: new Date(now), count: 1 }]);
    const service = new ApiKeyRateLimitService({ $queryRaw: query } as never);

    expect((await service.consume('key-a', now)).exceeded).toBe(false);
    expect((await service.consume('key-a', now)).exceeded).toBe(true);
    expect((await service.consume('key-b', now)).exceeded).toBe(false);
    expect(query.mock.calls.map((call) => call[1])).toEqual(['api:key-a', 'api:key-a', 'api:key-b']);
  });

  it('calculates the remaining allowance and expiry from the database window', async () => {
    const now = 1_000 + DEFAULT_API_KEY_RATE_WINDOW_MS;
    const query = vi.fn().mockResolvedValue([{ startedAt: new Date(now), count: 1 }]);
    const service = new ApiKeyRateLimitService({ $queryRaw: query } as never);

    expect(await service.consume('key-a', now)).toEqual({
      limit: DEFAULT_API_KEY_RATE_LIMIT,
      remaining: DEFAULT_API_KEY_RATE_LIMIT - 1,
      retryAfterSeconds: 60,
      exceeded: false,
    });
    expect(query.mock.calls[0]).toContainEqual(new Date(now - DEFAULT_API_KEY_RATE_WINDOW_MS));
  });
});
