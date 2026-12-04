import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import type { UserStatus } from "@prisma/client";
import request from "supertest";
import bcrypt from "bcrypt";
import { randomUUID, createHash } from "node:crypto";
import { Clock } from "../src/bookings/clock.service.js";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { AdminBootstrapService } from "../src/auth/admin-bootstrap.service.js";
import { sessionFixture } from "./fixtures.js";

const password = "StrongPassword123!";
const fixedNow = new Date("2026-04-20T08:30:00Z");
const future = (hours = 2) =>
  new Date(
    Math.floor(fixedNow.getTime() / 3_600_000) * 3_600_000 + hours * 3_600_000,
  );
const cookieFrom = (response: request.Response) =>
  String(response.headers["set-cookie"]?.[0]).split(";")[0];

describe("M3 accounts, sessions, notifications and public API", () => {
  let app: INestApplication;
  let db: PrismaService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(Clock)
      .useValue({ now: () => new Date(fixedNow) })
      .compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
  });
  afterAll(async () => {
    await app?.close();
  });

  async function student(status: UserStatus = "APPROVED") {
    return db.user.create({
      data: {
        name: "Test Student",
        email: `${randomUUID()}@example.test`,
        role: "STUDENT",
        status,
        passwordHash: await bcrypt.hash(password, 4),
      },
    });
  }
  const room = () =>
    db.room.create({
      data: {
        name: "Room A",
        type: "meeting",
        capacity: 8,
        location: "Campus",
        equipment: ["wifi", "power", "whiteboard"],
      },
    });
  function login(email: string, cookie?: string, submitted = password) {
    const call = request(app.getHttpServer()).post("/auth/login");
    if (cookie) call.set("Cookie", cookie);
    return call.send({ email, password: submitted });
  }
  function keyFor(
    adminCookie: string,
    userId?: string,
    scopes = ["bookings:read", "bookings:write"],
  ) {
    return request(app.getHttpServer())
      .post("/admin/api-keys")
      .set("Cookie", adminCookie)
      .send({
        name: "Test integration",
        scopes,
        ...(userId ? { userId } : {}),
      });
  }
  async function booking(
    userId: string,
    roomId: string,
    start: Date,
    status: "confirmed" | "cancelled" = "confirmed",
  ) {
    return db.booking.create({
      data: {
        userId,
        roomId,
        roomType: "meeting",
        policyVersion: 1,
        startsAt: start,
        endsAt: new Date(start.getTime() + 3_600_000),
        status,
      },
    });
  }

  it("keeps self-registration pending and notifies only approved admins", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const other = await student();
    const response = await request(app.getHttpServer())
      .post("/auth/register")
      .send({
        fullName: "New Student",
        email: "new@example.test",
        password,
        acceptedTerms: true,
      })
      .expect(201);
    expect(response.body).toMatchObject({ role: "STUDENT", status: "PENDING" });
    expect(response.body).not.toHaveProperty("passwordHash");
    const notifications = await db.notification.findMany();
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({
      userId: admin.id,
      type: "application.created",
      targetId: response.body.id,
    });
    expect(notifications[0].userId).not.toBe(other.id);
  });

  it.each(["STUDENT", "ADMIN"])(
    "admin-created %s accounts are approved immediately",
    async (role) => {
      const admin = await sessionFixture(db, "ADMIN");
      const created = await request(app.getHttpServer())
        .post("/admin/users")
        .set("Cookie", admin.cookie)
        .send({
          name: "Managed",
          email: "managed@example.test",
          password,
          role,
        })
        .expect(201);
      expect(created.body).toMatchObject({ role, status: "APPROVED" });
      await login("managed@example.test").expect(200);
    },
  );

  it("uses the same status transitions for generic approve and reactivate", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const target = await student("PENDING");
    for (const status of ["APPROVED", "SUSPENDED", "APPROVED"]) {
      await request(app.getHttpServer())
        .patch(`/admin/users/${target.id}/status`)
        .set("Cookie", admin.cookie)
        .send({ status })
        .expect(200);
    }
    expect(await db.notification.count({ where: { userId: target.id } })).toBe(
      3,
    );
    await request(app.getHttpServer())
      .patch(`/admin/users/${target.id}/status`)
      .set("Cookie", admin.cookie)
      .send({ status: "PENDING" })
      .expect(409);
    await request(app.getHttpServer())
      .patch(`/admin/users/${target.id}/approve`)
      .set("Cookie", admin.cookie)
      .expect(409);
  });

  it("atomically rolls back status if its notification cannot be persisted", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const target = await student("PENDING");
    const { NotificationsService } =
      await import("../src/notifications/notifications.service.js");
    const spy = vi
      .spyOn(app.get(NotificationsService), "createInTransaction")
      .mockRejectedValueOnce(new Error("Test notification failure"));
    try {
      await request(app.getHttpServer())
        .patch(`/admin/users/${target.id}/approve`)
        .set("Cookie", admin.cookie)
        .expect(500);
      expect(
        (await db.user.findUniqueOrThrow({ where: { id: target.id } })).status,
      ).toBe("PENDING");
    } finally {
      spy.mockRestore();
    }
  });

  it("replaces the current browser session but preserves another device session", async () => {
    const first = await student();
    const second = await student();
    const firstLogin = await login(first.email).expect(200);
    const device = await login(first.email).expect(200);
    const switched = await login(second.email, cookieFrom(firstLogin)).expect(
      200,
    );
    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookieFrom(firstLogin))
      .expect(401);
    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookieFrom(device))
      .expect(200);
    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookieFrom(switched))
      .expect(200);
    expect(me.body.id).toBe(second.id);
  });

  it("keeps the old session when switching accounts fails", async () => {
    const user = await student();
    const signedIn = await login(user.email).expect(200);
    await login(
      "unknown@example.test",
      cookieFrom(signedIn),
      "WrongPassword123!",
    ).expect(401);
    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookieFrom(signedIn))
      .expect(200);
  });

  it("sets Secure, HttpOnly and SameSite=Lax for HTTPS even in development", async () => {
    const user = await student();
    const previous = process.env.FRONTEND_ORIGIN;
    try {
      process.env.FRONTEND_ORIGIN = "https://localhost";
      const response = await login(user.email).expect(200);
      expect(response.headers["set-cookie"][0]).toContain("Secure");
      expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
      expect(response.headers["set-cookie"][0]).toContain("SameSite=Lax");
      const logout = await request(app.getHttpServer())
        .post("/auth/logout")
        .set("Cookie", cookieFrom(response))
        .expect(200);
      expect(logout.headers["set-cookie"][0]).toContain("Secure");
    } finally {
      if (previous === undefined) delete process.env.FRONTEND_ORIGIN;
      else process.env.FRONTEND_ORIGIN = previous;
    }
  });

  it("suspends atomically, cancels future bookings and never restores them on reactivation", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await student();
    const signedIn = await login(user.email).expect(200);
    const booked = await booking(user.id, (await room()).id, future());
    await request(app.getHttpServer())
      .patch(`/admin/users/${user.id}/suspend`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(
      await db.booking.findUnique({ where: { id: booked.id } }),
    ).toMatchObject({
      status: "cancelled",
      cancellationReason: "account.suspended",
    });
    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookieFrom(signedIn))
      .expect(401);
    await request(app.getHttpServer())
      .patch(`/admin/users/${user.id}/reactivate`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(
      (await db.booking.findUniqueOrThrow({ where: { id: booked.id } })).status,
    ).toBe("cancelled");
  });

  it("deletes an inactive student, cancels future bookings and preserves all booking history", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await student();
    const r = await room();
    const upcoming = await booking(user.id, r.id, future());
    const past = await booking(user.id, r.id, future(-48));
    const apiKey = await keyFor(admin.cookie, user.id).expect(201);
    await request(app.getHttpServer())
      .delete(`/admin/users/${user.id}`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(await db.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(
      await db.booking.findUnique({ where: { id: upcoming.id } }),
    ).toMatchObject({
      userId: null,
      status: "cancelled",
      cancellationReason: "account.deleted",
    });
    expect(
      await db.booking.findUnique({ where: { id: past.id } }),
    ).toMatchObject({ userId: null, status: "confirmed" });
    const retainedKey = await db.apiKey.findUniqueOrThrow({
      where: { id: apiKey.body.id },
    });
    expect(retainedKey.revokedAt).not.toBeNull();
    expect(retainedKey.userId).toBeNull();
  });

  it("blocks deletion while a booking is running without cancelling other bookings or revoking sessions", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await student();
    const r = await room();
    const ongoing = await booking(user.id, r.id, future(0));
    const upcoming = await booking(user.id, r.id, future(2));
    const signedIn = await login(user.email).expect(200);
    const response = await request(app.getHttpServer())
      .delete(`/admin/users/${user.id}`)
      .set("Cookie", admin.cookie)
      .expect(409);
    expect(response.body.code).toBe("ACTIVE_BOOKING_EXISTS");
    expect(
      await db.booking.count({
        where: { id: { in: [ongoing.id, upcoming.id] }, status: "confirmed" },
      }),
    ).toBe(2);
    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookieFrom(signedIn))
      .expect(200);
  });

  it("requires a student identity for booking keys and rejects inactive or admin identities", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    await keyFor(admin.cookie).expect(400);
    await keyFor(admin.cookie, admin.id).expect(400);
    await keyFor(admin.cookie, (await student("SUSPENDED")).id).expect(400);
    const user = await student();
    const response = await keyFor(admin.cookie, user.id).expect(201);
    expect(response.body.userId).toBe(user.id);
    expect(response.body.key).toMatch(/^tk_live_/);
    expect(response.body).not.toHaveProperty("keyHash");
    const listed = await request(app.getHttpServer())
      .get("/admin/api-keys")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(listed.body.keys[0]).not.toHaveProperty("key");
    expect(listed.body.keys[0]).not.toHaveProperty("keyHash");
  });

  it("rejects unsupported scopes on new keys but preserves old key metadata", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    await keyFor(admin.cookie, undefined, ["analytics:read"]).expect(400);
    await db.apiKey.create({
      data: {
        name: "Legacy",
        keyHash: "legacy-hash",
        scopes: ["analytics:read"],
      },
    });
    const listed = await request(app.getHttpServer())
      .get("/admin/api-keys")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(listed.body.keys[0].scopes).toEqual(["analytics:read"]);
  });

  it("combines session and API bookings in one student quota", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await sessionFixture(db);
    const r = await room();
    await booking(user.id, r.id, future(2));
    const key = await keyFor(admin.cookie, user.id).expect(201);
    const start = future(26);
    const created = await request(app.getHttpServer())
      .post("/api/public/bookings")
      .auth(key.body.key, { type: "bearer" })
      .send({
        roomId: r.id,
        startTime: start.toISOString(),
        endTime: new Date(start.getTime() + 3_600_000).toISOString(),
      })
      .expect(201);
    expect(
      await db.booking.findUnique({ where: { id: created.body.id } }),
    ).toMatchObject({ userId: user.id, apiKeyId: key.body.id });
    await request(app.getHttpServer()).patch(`/bookings/${created.body.id}/approve`)
      .set("Cookie", admin.cookie).expect(200);
    const otherKey = await keyFor(admin.cookie, user.id).expect(201);
    await request(app.getHttpServer())
      .post("/api/public/bookings")
      .auth(otherKey.body.key, { type: "bearer" })
      .send({
        roomId: r.id,
        startTime: future(28).toISOString(),
        endTime: future(29).toISOString(),
      })
      .expect(409);
  });

  it("blocks unbound legacy keys from booking without deleting their historical records", async () => {
    const raw = "tk_live_legacy-test";
    await db.apiKey.create({
      data: {
        name: "Legacy",
        keyHash: createHash("sha256").update(raw).digest("hex"),
        scopes: ["bookings:write"],
      },
    });
    const r = await room();
    const response = await request(app.getHttpServer())
      .post("/api/public/bookings")
      .auth(raw, { type: "bearer" })
      .send({
        roomId: r.id,
        startTime: future().toISOString(),
        endTime: future(3).toISOString(),
      })
      .expect(403);
    expect(response.body.code).toBe("STUDENT_IDENTITY_REQUIRED");
    expect(await db.apiKey.count()).toBe(1);
  });

  it("provides key-owned cancellation, hides other keys bookings and notifies the student", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await student();
    const first = await keyFor(admin.cookie, user.id).expect(201);
    const other = await keyFor(admin.cookie, user.id).expect(201);
    const r = await room();
    const created = await request(app.getHttpServer())
      .post("/api/public/bookings")
      .auth(first.body.key, { type: "bearer" })
      .send({
        roomId: r.id,
        startTime: future().toISOString(),
        endTime: future(3).toISOString(),
      })
      .expect(201);
    await request(app.getHttpServer())
      .delete(`/api/public/bookings/${created.body.id}`)
      .auth(other.body.key, { type: "bearer" })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/public/bookings/${created.body.id}`)
      .auth(first.body.key, { type: "bearer" })
      .expect(200);
    const count = await db.notification.count();
    await request(app.getHttpServer())
      .delete(`/api/public/bookings/${created.body.id}`)
      .auth(first.body.key, { type: "bearer" })
      .expect(200);
    expect(await db.notification.count()).toBe(count);
    expect(
      await db.notification.findFirst({
        where: { userId: user.id, type: "booking.cancelled" },
      }),
    ).not.toBeNull();
  });

  it("rejects keys linked to suspended students", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await student();
    const key = await keyFor(admin.cookie, user.id).expect(201);
    await request(app.getHttpServer())
      .patch(`/admin/users/${user.id}/suspend`)
      .set("Cookie", admin.cookie)
      .expect(200);
    await request(app.getHttpServer())
      .get("/api/public/bookings")
      .auth(key.body.key, { type: "bearer" })
      .expect(401);
  });

  it("requires a complete PUT body and replaces arrays while keeping PATCH partial", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const key = await keyFor(admin.cookie, undefined, [
      "rooms:read",
      "rooms:write",
    ]).expect(201);
    const r = await room();
    const call = () =>
      request(app.getHttpServer())
        .put(`/api/public/rooms/${r.id}`)
        .auth(key.body.key, { type: "bearer" });
    await call().send({ name: "Incomplete" }).expect(400);
    const { id, type, capacity, location, active } = r;
    const replacement = { name: "Replaced", type, capacity, location, active, equipment: ["wifi", "power"] };
    await call().send(replacement).expect(400);
    const replaced = await call()
      .send({ ...replacement, availableHours: [8, 9, 14] })
      .expect(200);
    expect(replaced.body.equipment).toEqual(["wifi", "power"]);
    expect(replaced.body.availableHours).toEqual([8, 9, 14]);
    await request(app.getHttpServer())
      .patch(`/api/public/rooms/${id}`)
      .auth(key.body.key, { type: "bearer" })
      .send({ name: "Patched" })
      .expect(200);
    expect(
      (await db.room.findUniqueOrThrow({ where: { id } })).equipment,
    ).toEqual(["wifi", "power"]);
    expect((await db.room.findUniqueOrThrow({ where: { id } })).availableHours)
      .toEqual([8, 9, 14]);
  });

  it("keeps notification ownership and does not generate notifications for read/delete operations", async () => {
    const first = await sessionFixture(db);
    const second = await sessionFixture(db);
    const notification = await db.notification.create({
      data: {
        userId: first.id,
        title: "Legacy title",
        message: "Legacy message",
      },
    });
    await request(app.getHttpServer())
      .patch(`/notifications/${notification.id}/read`)
      .set("Cookie", second.cookie)
      .expect(404);
    const read = await request(app.getHttpServer())
      .patch(`/notifications/${notification.id}/read`)
      .set("Cookie", first.cookie)
      .expect(200);
    expect(read.body).toMatchObject({
      isRead: true,
      type: null,
      title: "Legacy title",
      data: {},
    });
    expect(await db.notification.count()).toBe(1);
    await request(app.getHttpServer())
      .delete(`/notifications/${notification.id}`)
      .set("Cookie", first.cookie)
      .expect(200);
    expect(await db.notification.count()).toBe(0);
  });

  it("leaves an existing approved admin unchanged even if obsolete bootstrap settings are invalid", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const oldEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
    const oldPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    try {
      process.env.BOOTSTRAP_ADMIN_EMAIL = "invalid";
      process.env.BOOTSTRAP_ADMIN_PASSWORD = "x";
      await app.get(AdminBootstrapService).createFirstAdminFromEnvironment();
      expect(
        (await db.user.findUniqueOrThrow({ where: { id: admin.id } })).email,
      ).toBe(admin.email);
      expect(await db.user.count()).toBe(1);
    } finally {
      if (oldEmail === undefined) delete process.env.BOOTSTRAP_ADMIN_EMAIL;
      else process.env.BOOTSTRAP_ADMIN_EMAIL = oldEmail;
      if (oldPassword === undefined)
        delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
      else process.env.BOOTSTRAP_ADMIN_PASSWORD = oldPassword;
    }
  });

  it("documents student binding, complete PUT, cancellation and security responses in Swagger", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/docs-json")
      .expect(200);
    expect(response.body.paths["/api/public/rooms/{id}"].put).toBeDefined();
    expect(
      response.body.paths["/api/public/bookings/{id}"].delete,
    ).toBeDefined();
    expect(
      response.body.components.schemas.CreateApiKeyDto.properties.userId,
    ).toBeDefined();
    expect(response.body.components.schemas.ReplaceRoomDto.required).toEqual(
      expect.arrayContaining([
        "name",
        "type",
        "location",
        "capacity",
        "equipment",
        "active",
      ]),
    );
  });
  it("serializes two administrators demoting each other and retains an approved administrator", async () => {
    const first = await sessionFixture(db, "ADMIN");
    const second = await sessionFixture(db, "ADMIN");
    const results = await Promise.all([
      request(app.getHttpServer())
        .patch(`/admin/users/${second.id}/role`)
        .set("Cookie", first.cookie)
        .send({ role: "STUDENT" }),
      request(app.getHttpServer())
        .patch(`/admin/users/${first.id}/role`)
        .set("Cookie", second.cookie)
        .send({ role: "STUDENT" }),
    ]);
    expect(results.filter((result) => result.status === 200)).toHaveLength(1);
    expect(
      results.filter((result) => [401, 403].includes(result.status)),
    ).toHaveLength(1);
    expect(
      await db.user.count({ where: { role: "ADMIN", status: "APPROVED" } }),
    ).toBe(1);
  });

  it("serializes student requests across several API keys and the browser", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await sessionFixture(db);
    const r = await room();
    await booking(user.id, r.id, future(2));
    await booking(user.id, r.id, future(26));
    const first = await keyFor(admin.cookie, user.id).expect(201);
    const second = await keyFor(admin.cookie, user.id).expect(201);
    const publicBook = (raw: string, hours: number) =>
      request(app.getHttpServer())
        .post("/api/public/bookings")
        .auth(raw, { type: "bearer" })
        .send({
          roomId: r.id,
          startTime: future(hours).toISOString(),
          endTime: future(hours + 1).toISOString(),
        });
    const responses = await Promise.all([
      publicBook(first.body.key, 50),
      publicBook(second.body.key, 74),
      request(app.getHttpServer())
        .post("/bookings")
        .set("Cookie", user.cookie)
        .send({ roomId: r.id, startsAt: future(98).toISOString() }),
    ]);
    expect(responses.every((response) => response.status === 201)).toBe(true);
    const reviewed = await Promise.all(responses.map((response) =>
      request(app.getHttpServer()).patch(`/bookings/${response.body.id}/approve`).set("Cookie", admin.cookie)));
    expect(
      reviewed.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([200, 409, 409]);
    expect(
      await db.booking.count({
        where: { userId: user.id, status: "confirmed" },
      }),
    ).toBe(3);
  });

  it("does not leave confirmed future bookings after concurrent deletion and booking creation", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const user = await sessionFixture(db);
    const r = await room();
    const results = await Promise.all([
      request(app.getHttpServer())
        .post("/bookings")
        .set("Cookie", user.cookie)
        .send({ roomId: r.id, startsAt: future().toISOString() }),
      request(app.getHttpServer())
        .delete(`/admin/users/${user.id}`)
        .set("Cookie", admin.cookie),
    ]);
    expect(results[1].status).toBe(200);
    expect([201, 401, 403]).toContain(results[0].status);
    expect(await db.booking.count({ where: { status: "confirmed" } })).toBe(0);
    expect(await db.user.findUnique({ where: { id: user.id } })).toBeNull();
  });

  it("creates the first approved administrator once under concurrent bootstrap calls", async () => {
    const oldEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
    const oldPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    try {
      process.env.BOOTSTRAP_ADMIN_EMAIL = "first@example.test";
      process.env.BOOTSTRAP_ADMIN_PASSWORD = password;
      const bootstrap = app.get(AdminBootstrapService);
      await Promise.all([
        bootstrap.createFirstAdminFromEnvironment(),
        bootstrap.createFirstAdminFromEnvironment(),
      ]);
      const users = await db.user.findMany();
      expect(users).toHaveLength(1);
      expect(users[0]).toMatchObject({
        email: "first@example.test",
        isPrimaryAdmin: true,
        status: "APPROVED",
        role: "ADMIN",
      });
      expect(await bcrypt.compare(password, users[0].passwordHash)).toBe(true);
    } finally {
      if (oldEmail === undefined) delete process.env.BOOTSTRAP_ADMIN_EMAIL;
      else process.env.BOOTSTRAP_ADMIN_EMAIL = oldEmail;
      if (oldPassword === undefined)
        delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
      else process.env.BOOTSTRAP_ADMIN_PASSWORD = oldPassword;
    }
  });

  it.each([
    ["", ""],
    ["first@example.test", ""],
    ["", password],
  ])(
    "refuses first startup without both admin settings (%s)",
    async (email, secret) => {
      const oldEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
      const oldPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
      try {
        process.env.BOOTSTRAP_ADMIN_EMAIL = email;
        process.env.BOOTSTRAP_ADMIN_PASSWORD = secret;
        await expect(
          app.get(AdminBootstrapService).createFirstAdminFromEnvironment(),
        ).rejects.toThrow("root .env file");
        expect(await db.user.count()).toBe(0);
      } finally {
        if (oldEmail === undefined) delete process.env.BOOTSTRAP_ADMIN_EMAIL;
        else process.env.BOOTSTRAP_ADMIN_EMAIL = oldEmail;
        if (oldPassword === undefined)
          delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
        else process.env.BOOTSTRAP_ADMIN_PASSWORD = oldPassword;
      }
    },
  );

  it("accepts the configured first-admin password in a fresh session and keeps it after restart", async () => {
    const oldEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
    const oldPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    try {
      process.env.BOOTSTRAP_ADMIN_EMAIL = "  First@Example.Test  ";
      process.env.BOOTSTRAP_ADMIN_PASSWORD = password;
      const bootstrap = app.get(AdminBootstrapService);
      await bootstrap.createFirstAdminFromEnvironment();
      const response = await login("first@example.test").expect(200);
      expect(response.body).toMatchObject({
        role: "ADMIN",
        status: "APPROVED",
      });
      await bootstrap.createFirstAdminFromEnvironment();
      await login("first@example.test").expect(200);
      expect(await db.user.count()).toBe(1);
    } finally {
      if (oldEmail === undefined) delete process.env.BOOTSTRAP_ADMIN_EMAIL;
      else process.env.BOOTSTRAP_ADMIN_EMAIL = oldEmail;
      if (oldPassword === undefined)
        delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
      else process.env.BOOTSTRAP_ADMIN_PASSWORD = oldPassword;
    }
  });

  it("rejects cross-origin browser login before a session exists", async () => {
    const user = await student();
    const response = await request(app.getHttpServer())
      .post("/auth/login")
      .set("Origin", "https://untrusted.example")
      .send({ email: user.email, password })
      .expect(403);
    expect(response.body).toMatchObject({
      code: "CSRF_ORIGIN_INVALID",
      details: [],
    });
    expect(await db.session.count()).toBe(0);
  });

  it("does not cache session, API key or notification responses", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    for (const path of ["/auth/me", "/admin/api-keys", "/notifications"]) {
      const response = await request(app.getHttpServer())
        .get(path)
        .set("Cookie", admin.cookie)
        .expect(200);
      expect(response.headers["cache-control"]).toBe("no-store");
    }
  });
});
