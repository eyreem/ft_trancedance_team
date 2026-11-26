import bcrypt from "bcrypt";
import { AuthService } from "./auth.service.js";
import { LoginRateLimitService } from "./login-rate-limit.service.js";

describe("AuthService security", () => {
  const password = "StrongPassword123!";

  async function serviceFor(user: Record<string, unknown> | null) {
    const prisma = {
      user: {
        findUnique: async () => user,
      },
      session: {
        create: async () => undefined,
      },
    } as never;
    return new AuthService(prisma, {} as never, new LoginRateLimitService());
  }

  it("rejects unknown users and wrong passwords without leaking which failed", async () => {
    const unknownUser = await serviceFor(null);
    await expect(
      unknownUser.login({ email: "missing@example.com", password }),
    ).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password",
    });

    const user = await serviceFor({
      id: "user-id",
      email: "user@example.com",
      passwordHash: await bcrypt.hash(password, 4),
      role: "STUDENT",
      status: "APPROVED",
      createdAt: new Date(),
    });
    await expect(
      user.login({ email: "user@example.com", password: "WrongPassword123!" }),
    ).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password",
    });
  });

  it.each([
    ["PENDING", "ACCOUNT_PENDING"],
    ["REJECTED", "ACCOUNT_REJECTED"],
    ["SUSPENDED", "ACCOUNT_SUSPENDED"],
  ] as const)(
    "rejects %s accounts before creating a session",
    async (status, code) => {
      const service = await serviceFor({
        id: "user-id",
        email: "user@example.com",
        passwordHash: await bcrypt.hash(password, 4),
        role: "STUDENT",
        status,
        createdAt: new Date(),
      });

      await expect(
        service.login({ email: "user@example.com", password }),
      ).rejects.toMatchObject({
        status: 403,
        code,
      });
    },
  );

  it("applies the role from an admin user update", async () => {
    const updatedUser = {
      id: "user-id",
      email: "user@example.com",
      role: "ADMIN",
      status: "APPROVED",
      createdAt: new Date(),
    };
    const transaction = {
      $executeRaw: async () => 1,
      user: {
        findUnique: async () => ({
          id: "user-id",
          role: "STUDENT",
          status: "APPROVED",
        }),
        count: async () => 2,
        update: async () => updatedUser,
      },
      auditLog: { create: async () => ({}) },
    };
    const prisma = {
      $transaction: async (callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
    };
    const service = new AuthService(prisma as never, {} as never, new LoginRateLimitService());

    await expect(
      service.updateAdminUser("user-id", { role: "ADMIN" }, "admin-id"),
    ).resolves.toMatchObject({ id: "user-id", role: "ADMIN" });
  });

  it.each([
    ["general user edit", (service: AuthService) =>
      service.updateAdminUser("admin-id", { role: "STUDENT" }, "admin-id")],
    ["role endpoint", (service: AuthService) =>
      service.updateUserRole("admin-id", "STUDENT", "admin-id")],
  ])("prevents self-demotion through the %s", async (_path, invoke) => {
    const transaction = {
      $executeRaw: async () => 1,
      user: {
        findUnique: async () => ({
          id: "admin-id",
          role: "ADMIN",
          status: "APPROVED",
        }),
      },
    };
    const prisma = {
      $transaction: async (callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
    };
    const service = new AuthService(prisma as never, {} as never, new LoginRateLimitService());

    await expect(invoke(service)).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("blocks a sixth failed login attempt in the same email/IP window", async () => {
    const service = await serviceFor(null);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(
        service.login({ email: "missing@example.com", password }, "192.0.2.1"),
      ).rejects.toMatchObject({ status: 401 });
    }
    await expect(
      service.login({ email: "missing@example.com", password }, "192.0.2.1"),
    ).rejects.toMatchObject({ status: 429, code: "RATE_LIMIT_EXCEEDED" });
  });

  it("invalidates all sessions atomically when an admin changes a password", async () => {
    const deletedSessions: unknown[] = [];
    const transaction = {
      $executeRaw: async () => 1,
      user: {
        findUnique: async () => ({
          id: "user-id",
          role: "STUDENT",
          status: "APPROVED",
        }),
        update: async () => ({
          id: "user-id",
          email: "user@example.com",
          role: "STUDENT",
          status: "APPROVED",
          createdAt: new Date(),
        }),
      },
      session: {
        deleteMany: async (args: unknown) => {
          deletedSessions.push(args);
          return { count: 2 };
        },
      },
      auditLog: { create: async () => ({}) },
    };
    const prisma = {
      $transaction: async (callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
    };
    const service = new AuthService(prisma as never, {} as never, new LoginRateLimitService());

    await service.updateAdminUser("user-id", { password }, "admin-id");

    expect(deletedSessions).toEqual([{ where: { userId: "user-id" } }]);
  });
});
