import { LoginRateLimitService } from './login-rate-limit.service.js';

describe('LoginRateLimitService', () => {
  it('limits failures by email and IP and resets on successful login', async () => {
    const service = new LoginRateLimitService();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      service.recordFailure('user@example.com', '192.0.2.1', 1_000);
    }
    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 1_001))
      .rejects.toThrow('Too many failed login attempts. Try again later.');
    await expect(service.assertAllowed('user@example.com', '192.0.2.2', 1_001))
      .resolves.toBeUndefined();
    await service.reset('user@example.com', '192.0.2.1');
    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 1_001))
      .resolves.toBeUndefined();
  });

  it('expires counters after the configured window', async () => {
    const service = new LoginRateLimitService();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      service.recordFailure('user@example.com', '192.0.2.1', 1_000);
    }
    await expect(service.assertAllowed('user@example.com', '192.0.2.1', 901_001))
      .resolves.toBeUndefined();
  });
});
