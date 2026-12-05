import { LoginRateLimitService } from './login-rate-limit.service.js';

describe('LoginRateLimitService', () => {
  it('limits attempts by email and IP and clears the database bucket after login', async () => {
    const query = vi.fn()
      .mockResolvedValueOnce([{ count: 5 }])
      .mockResolvedValueOnce([{ count: 6 }])
      .mockResolvedValueOnce([{ count: 1 }])
      .mockResolvedValueOnce([{ count: 1 }]);
    const remove = vi.fn();
    const service = new LoginRateLimitService({
      $queryRaw: query,
      rateLimitBucket: { deleteMany: remove },
    } as never);

    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 1_000)).resolves.toBeUndefined();
    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 1_001))
      .rejects.toThrow('Too many failed login attempts. Try again later.');
    await expect(service.assertAllowed('user@example.com', '192.0.2.2', 1_001)).resolves.toBeUndefined();
    const firstBucket = query.mock.calls[0][1];
    expect(query.mock.calls[1][1]).toBe(firstBucket);
    expect(query.mock.calls[2][1]).not.toBe(firstBucket);
    await service.reset('user@example.com', '192.0.2.1');
    expect(remove).toHaveBeenCalledWith({ where: { key: firstBucket } });
    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 1_001)).resolves.toBeUndefined();
  });

  it('passes the configured expiry boundary to the database', async () => {
    const query = vi.fn().mockResolvedValue([{ count: 1 }]);
    const service = new LoginRateLimitService({ $queryRaw: query } as never);
    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 901_001)).resolves.toBeUndefined();
    expect(query.mock.calls[0]).toContainEqual(new Date(1_001));
  });
});
