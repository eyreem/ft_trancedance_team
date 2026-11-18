import bcrypt from "bcrypt";
import { AuthService } from "./auth.service.js";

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
    return new AuthService(prisma, {} as never);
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
});
