import bcrypt from "bcrypt";
import { AuthService } from "./auth.service.js";

const password = "StrongPassword123!";
const admin = {
  id: "admin",
  name: "Admin",
  email: "admin@example.test",
  role: "ADMIN",
  status: "APPROVED",
  createdAt: new Date(),
};
const student = {
  id: "student",
  name: "Student",
  email: "student@example.test",
  role: "STUDENT",
  status: "APPROVED",
  createdAt: new Date(),
};

function fixture(user: Record<string, unknown> | null) {
  const tx = {
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn(),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) =>
        where.id === admin.id ? admin : user,
      ),
      count: vi.fn(async () => 2),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...user,
        ...data,
      })),
    },
    session: { create: vi.fn(), deleteMany: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx),
  };
  const notifications = {
    createInTransaction: vi.fn(),
    notifyAdmins: vi.fn(async () => []),
    publishFor: vi.fn(),
  };
  const changes = { publish: vi.fn() };
  const rateLimit = { assertAllowed: vi.fn(), reset: vi.fn() };
  const service = new AuthService(
    prisma as never,
    notifications as never,
    rateLimit as never,
    changes as never,
    { now: () => new Date() } as never,
  );
  return { service, tx, notifications, changes, rateLimit };
}

describe("AuthService security", () => {
  it("returns the same error for unknown users and wrong passwords", async () => {
    const unknown = fixture(null);
    await expect(
      unknown.service.login({ email: student.email, password }),
    ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
    const wrong = fixture({
      ...student,
      passwordHash: await bcrypt.hash(password, 4),
    });
    await expect(
      wrong.service.login({
        email: student.email,
        password: "WrongPassword123!",
      }),
    ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
  });

  it.each([
    ["PENDING", "ACCOUNT_PENDING"],
    ["REJECTED", "ACCOUNT_REJECTED"],
    ["SUSPENDED", "ACCOUNT_SUSPENDED"],
  ])(
    "rejects %s without creating or deleting sessions",
    async (status, code) => {
      const { service, tx } = fixture({
        ...student,
        status,
        passwordHash: await bcrypt.hash(password, 4),
      });
      await expect(
        service.login({ email: student.email, password }, "ip", "old-cookie"),
      ).rejects.toMatchObject({ status: 403, code });
      expect(tx.session.create).not.toHaveBeenCalled();
      expect(tx.session.deleteMany).not.toHaveBeenCalled();
    },
  );

  it("replaces only the supplied browser session on successful login", async () => {
    const { service, tx } = fixture({
      ...student,
      passwordHash: await bcrypt.hash(password, 4),
    });
    const result = await service.login(
      { email: student.email, password },
      "ip",
      "old-cookie",
    );
    expect(tx.session.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: expect.any(String) },
    });
    expect(tx.session.deleteMany.mock.calls[0][0].where).not.toHaveProperty(
      "userId",
    );
    expect(tx.session.create).toHaveBeenCalledOnce();
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(result.token).toHaveLength(43);
  });

  it("updates the role and invalidates old sessions", async () => {
    const { service, tx } = fixture(student);
    await expect(
      service.updateAdminUser(student.id, { role: "ADMIN" }, admin.id),
    ).resolves.toMatchObject({ role: "ADMIN" });
    expect(tx.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: student.id },
    });
  });

  it.each(["PENDING", "SUSPENDED", "REJECTED"])("does not promote a %s student", async (status) => {
    const { service, tx } = fixture({ ...student, status });
    await expect(service.updateUserRole(student.id, "ADMIN", admin.id))
      .rejects.toMatchObject({ status: 409, code: "ADMIN_APPROVAL_REQUIRED" });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it.each(["delete", "suspend", "demote"])("protects the first administrator from %s", async (action) => {
    const target = { ...admin, id: "primary-admin", isPrimaryAdmin: true };
    const { service } = fixture(target);
    const operation = action === "delete" ? service.deleteUser(target.id, admin.id)
      : action === "suspend" ? service.suspendAccount(target.id, admin.id)
        : service.updateUserRole(target.id, "STUDENT", admin.id);
    await expect(operation).rejects.toMatchObject({ status: 403, code: "PRIMARY_ADMIN_PROTECTED" });
  });

  it.each(["general edit", "role endpoint"])(
    "blocks self-demotion through %s",
    async (path) => {
      const { service } = fixture(admin);
      const request =
        path === "general edit"
          ? service.updateAdminUser(admin.id, { role: "STUDENT" }, admin.id)
          : service.updateUserRole(admin.id, "STUDENT", admin.id);
      await expect(request).rejects.toMatchObject({
        status: 403,
        code: "FORBIDDEN",
      });
    },
  );

  it("rejects an actor whose admin access changed after the guard", async () => {
    const { service, tx } = fixture(student);
    tx.user.findUnique.mockResolvedValue(student);
    await expect(
      service.updateAdminUser(student.id, { name: "Other" }, admin.id),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("stops before reading accounts when the login limiter blocks the request", async () => {
    const { service, tx, rateLimit } = fixture(null);
    const blocked = new Error("Too many login attempts");
    rateLimit.assertAllowed.mockRejectedValue(blocked);
    await expect(service.login({ email: student.email, password }, "ip"))
      .rejects.toBe(blocked);
    expect(rateLimit.assertAllowed).toHaveBeenCalledWith(student.email, "ip");
    expect(tx.user.findUnique).not.toHaveBeenCalled();
  });

  it("invalidates sessions on password change without including a hash in notifications or audit data", async () => {
    const { service, tx, notifications } = fixture(student);
    await service.updateAdminUser(student.id, { password }, admin.id);
    expect(tx.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: student.id },
    });
    const persistedHash = tx.user.update.mock.calls[0][0].data
      .passwordHash as string;
    expect(await bcrypt.compare(password, persistedHash)).toBe(true);
    expect(JSON.stringify(tx.auditLog.create.mock.calls)).not.toContain(
      persistedHash,
    );
    expect(
      JSON.stringify(notifications.createInTransaction.mock.calls),
    ).not.toContain(password);
  });
});
