import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { Clock } from "../src/bookings/clock.service.js";
import { CampusChanges } from "../src/bookings/campus-changes.js";
import { sessionFixture } from "./fixtures.js";

const NOW = new Date("2026-04-20T08:30:00Z");
const at = (day = 21, hour = 10) =>
  `2026-04-${day}T${String(hour).padStart(2, "0")}:00:00+01:00`;

describe("Weekly bookings, availability and concurrent writes", () => {
  let app: INestApplication;
  let db: PrismaService;
  let now = NOW;
  let student: Awaited<ReturnType<typeof sessionFixture>>;
  let other: typeof student;
  let admin: typeof student;
  let meeting: string;
  let study: string;
  const http = () => request(app.getHttpServer());
  const book = (roomId = meeting, startsAt = at(), cookie = student.cookie) =>
    http().post("/bookings").set("Cookie", cookie).send({ roomId, startsAt });
  const approve = (id: string) =>
    http().patch(`/bookings/${id}/approve`).set("Cookie", admin.cookie);
  async function confirmed(roomId = meeting, startsAt = at(), cookie = student.cookie) {
    const created = await book(roomId, startsAt, cookie).expect(201);
    return approve(created.body.id).expect(200);
  }
  async function submitAndReview(roomId = meeting, startsAt = at(), cookie = student.cookie) {
    const created = await book(roomId, startsAt, cookie);
    return created.status === 201 ? approve(created.body.id) : created;
  }
  const cancel = (id: string, cookie = student.cookie) =>
    http().patch(`/bookings/${id}/cancel`).set("Cookie", cookie);
  const disable = (id = meeting) =>
    http().delete(`/rooms/${id}`).set("Cookie", admin.cookie);
  async function room(type: "meeting" | "study" = "meeting") {
    return db.room.create({
      data: {
        name: `${type} room`,
        type,
        capacity: 8,
        location: "Campus",
        equipment: ["wifi", "power"],
      },
    });
  }
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock)
      .useValue({ now: () => new Date(now) })
      .compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
  });
  beforeEach(async () => {
    now = NOW;
    student = await sessionFixture(db);
    other = await sessionFixture(db);
    admin = await sessionFixture(db, "ADMIN");
    meeting = (await room()).id;
    study = (await room("study")).id;
  });
  afterAll(() => app.close());

  it("derives one-hour meetings and four-hour study sessions on the server", async () => {
    const a = await confirmed();
    const b = await confirmed(study, at(21, 12));
    expect(a.body).toMatchObject({
      userId: student.id,
      roomType: "meeting",
      policyVersion: 3,
      endsAt: "2026-04-21T10:00:00.000Z",
    });
    expect(b.body).toMatchObject({
      roomType: "study",
      startsAt: "2026-04-21T11:00:00.000Z",
      endsAt: "2026-04-21T15:00:00.000Z",
    });
  });
  it("requires approval, student role and server-owned identity", async () => {
    await book(meeting, at(), "").expect(401);
    await book(meeting, at(), admin.cookie).expect(403);
    const pending = await sessionFixture(db, "STUDENT", "PENDING");
    await book(meeting, at(), pending.cookie).expect(403);
    await http()
      .post("/bookings")
      .set("Cookie", student.cookie)
      .send({ roomId: meeting, startsAt: at(), userId: other.id })
      .expect(400);
  });
  it.each([
    "bad",
    "2026-04-21T10:00:00",
    at(21, 10).replace(":00:00", ":30:00"),
    at(19),
    at(27),
    "2026-02-30T10:00:00Z",
  ])(
    "rejects invalid, past, partial-hour or next-week time %s",
    async (time) => {
      await book(meeting, time).expect(400);
    },
  );
  it("allows midnight as exclusive end, but rejects study sessions extending into another day", async () => {
    await book(study, at(21, 21)).expect(400);
    await confirmed(study, at(26, 16));
    await confirmed(meeting, at(26, 23), other.cookie);
  });
  it("applies the daily limit across rooms of the same type", async () => {
    await confirmed();
    const result = await book((await room()).id, at(21, 15)).expect(409);
    expect(result.body.code).toBe("DAILY_BOOKING_LIMIT");
  });
  it("prevents overlap between a meeting and study, while allowing adjacent intervals", async () => {
    await confirmed(study, at(21, 8));
    expect((await book(meeting, at(21, 11)).expect(409)).body.code).toBe(
      "STUDENT_BOOKING_OVERLAP",
    );
    await confirmed(meeting, at(21, 12));
  });
  it("allows three bookings of each type and rejects a fourth independently", async () => {
    for (const day of [21, 22, 23]) {
      await confirmed(meeting, at(day, 10));
      await confirmed(study, at(day, 12));
    }
    for (const id of [meeting, study])
      expect((await book(id, at(24, id === study ? 12 : 10)).expect(409)).body.code).toBe(
        "WEEKLY_BOOKING_LIMIT",
      );
  });
  it("counts completed bookings and naturally opens the next campus week", async () => {
    for (const day of [21, 22, 23]) await confirmed(meeting, at(day));
    now = new Date("2026-04-24T08:30:00Z");
    await book(meeting, at(24)).expect(409);
    now = new Date("2026-04-27T08:30:00Z");
    await confirmed(meeting, at(28));
    expect(await db.booking.count()).toBe(4);
  });
  it("refunds daily and weekly quota on cancellation and emits once", async () => {
    const events: unknown[] = [];
    const subscription = app.get(CampusChanges).changes.subscribe((e) => {
      if (e.kind.startsWith("booking.")) events.push(e);
    });
    try {
      const first = await confirmed();
      for (const day of [22, 23]) await confirmed(meeting, at(day));
      await book(meeting, at(24)).expect(409);
      await cancel(first.body.id).expect(200);
      const count = await db.notification.count();
      await cancel(first.body.id).expect(200);
      expect(await db.notification.count()).toBe(count);
      await confirmed(meeting, at(21, 15));
      expect(
        events.filter(
          (e) => (e as { kind: string }).kind === "booking.cancelled",
        ),
      ).toHaveLength(1);
    } finally {
      subscription.unsubscribe();
    }
  });
  it("protects cancellation ownership and refuses cancellation once a booking begins", async () => {
    const first = await confirmed();
    await cancel(first.body.id, other.cookie).expect(404);
    now = new Date(at());
    await cancel(first.body.id).expect(409);
    await cancel(first.body.id, admin.cookie).expect(409);
  });
  it("lets an admin cancel and notifies the affected student", async () => {
    const first = await confirmed();
    await cancel(first.body.id, admin.cookie).expect(200);
    expect(
      await db.notification.findFirst({
        where: {
          userId: student.id,
          type: "booking.cancelled",
          targetId: first.body.id,
        },
      }),
    ).not.toBeNull();
  });
  it("serializes competing study requests when only one place remains", async () => {
    await db.room.update({ where: { id: study }, data: { capacity: 1 } });
    const responses = await Promise.all([
      submitAndReview(study, at(21, 8)),
      submitAndReview(study, at(21, 8), other.cookie),
    ]);
    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
    expect(await db.booking.count({ where: { status: "confirmed" } })).toBe(1);
  });
  it("serializes a student daily quota across separate rooms", async () => {
    const ids = [meeting, (await room()).id, (await room()).id];
    const results = await Promise.all(
      ids.map((id, index) => submitAndReview(id, at(21, 10 + index))),
    );
    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409, 409,
    ]);
  });
  it("serializes the weekly quota across different days", async () => {
    await confirmed(meeting, at(21));
    await confirmed(meeting, at(22));
    const results = await Promise.all(
      [23, 24, 25].map((day) => submitAndReview(meeting, at(day))),
    );
    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409, 409,
    ]);
  });
  it("serializes overlapping bookings of different types for one student", async () => {
    const results = await Promise.all([
      submitAndReview(study, at(21, 8)),
      submitAndReview(meeting, at(21, 10)),
    ]);
    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
  });
  it("returns physical availability separately from a student eligibility", async () => {
    await confirmed();
    const result = await http()
      .get(`/rooms/${study}/availability`)
      .set("Cookie", student.cookie)
      .query({ date: "2026-04-21" })
      .expect(200);
    const overlapping = result.body.slots.find((s: { localStart: string }) =>
      s.localStart.includes("T08:00"),
    );
    expect(overlapping).toMatchObject({
      available: true,
      bookable: false,
      reason: "STUDENT_BOOKING_OVERLAP",
    });
    const adminResult = await http()
      .get(`/rooms/${study}/availability`)
      .set("Cookie", admin.cookie)
      .query({ date: "2026-04-21" })
      .expect(200);
    expect(adminResult.body.slots[0]).toMatchObject({
      available: true,
      bookable: false,
      reason: "ADMIN_CANNOT_BOOK",
    });
    const next = await http()
      .get(`/rooms/${study}/availability`)
      .set("Cookie", student.cookie)
      .query({ date: "2026-04-27" })
      .expect(200);
    expect(next.body.slots).toEqual([]);
  });
  it("exposes policy and usage without exposing another student usage", async () => {
    await confirmed();
    const policy = await http()
      .get("/bookings/policy")
      .set("Cookie", student.cookie)
      .expect(200);
    expect(policy.body).toMatchObject({
      durationMinutes: { meeting: 60, study: 240 },
      dailyLimitPerType: 1,
      weeklyLimitPerType: 3,
    });
    const usage = await http()
      .get("/bookings/usage")
      .set("Cookie", student.cookie)
      .expect(200);
    expect(usage.body).toMatchObject({
      used: { meeting: 1, study: 0 },
      remaining: { meeting: 2, study: 3 },
    });
    await http()
      .get("/bookings/usage")
      .set("Cookie", student.cookie)
      .query({ userId: other.id })
      .expect(403);
    await http()
      .get("/bookings/usage")
      .set("Cookie", admin.cookie)
      .query({ userId: student.id })
      .expect(200);
  });
  it("retains history and cancels future bookings with notifications when disabling a room", async () => {
    const first = await confirmed();
    await disable().expect(200);
    expect(
      await db.booking.findUnique({ where: { id: first.body.id } }),
    ).toMatchObject({
      status: "cancelled",
      cancellationReason: "room.disabled",
    });
    expect(
      await db.notification.findFirst({
        where: {
          userId: student.id,
          targetId: first.body.id,
          type: "booking.cancelled",
        },
      }),
    ).not.toBeNull();
    await http()
      .patch(`/rooms/${meeting}`)
      .set("Cookie", admin.cookie)
      .send({ active: true })
      .expect(200);
    expect(
      (await db.booking.findUniqueOrThrow({ where: { id: first.body.id } }))
        .status,
    ).toBe("cancelled");
    await confirmed();
  });
  it("disables immediately, preserving a running booking and cancelling future ones", async () => {
    const current = await confirmed();
    const future = await confirmed(meeting, at(22), other.cookie);
    now = new Date(at());
    await disable().expect(200);
    expect((await db.booking.findUniqueOrThrow({ where: { id: current.body.id } })).status).toBe("confirmed");
    expect((await db.booking.findUniqueOrThrow({ where: { id: future.body.id } })).status).toBe("cancelled");
    expect((await db.room.findUniqueOrThrow({ where: { id: meeting } })).active).toBe(false);
  });
  it("keeps the room disabled after a concurrent create/disable race", async () => {
    const results = await Promise.all([book(), disable()]);
    expect(results[1].status).toBe(200);
    expect([201, 409]).toContain(results[0].status);
    expect(
      await db.booking.count({
        where: { roomId: meeting, status: "confirmed" },
      }),
    ).toBe(0);
    expect(
      (await db.room.findUniqueOrThrow({ where: { id: meeting } })).active,
    ).toBe(false);
  });
  it.each(["suspend", "delete", "cancel"] as const)(
    "does not deadlock room disable racing with %s",
    async (action) => {
      const first = await confirmed();
      let call;
      if (action === "cancel") call = cancel(first.body.id);
      else if (action === "delete")
        call = http()
          .delete(`/admin/users/${student.id}`)
          .set("Cookie", admin.cookie);
      else
        call = http()
          .patch(`/admin/users/${student.id}/suspend`)
          .set("Cookie", admin.cookie);
      const results = await Promise.all([disable(), call]);
      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect(await db.booking.count({ where: { status: "confirmed" } })).toBe(
        0,
      );
    },
  );
  it("prevents type changes with pending bookings and preserves historical type after completion", async () => {
    const first = await confirmed();
    await http()
      .patch(`/rooms/${meeting}`)
      .set("Cookie", admin.cookie)
      .send({ type: "study" })
      .expect(409);
    now = new Date(at(21, 11));
    await http()
      .patch(`/rooms/${meeting}`)
      .set("Cookie", admin.cookie)
      .send({ type: "study" })
      .expect(200);
    expect(
      (await db.booking.findUniqueOrThrow({ where: { id: first.body.id } }))
        .roomType,
    ).toBe("meeting");
  });
  it("normalizes equipment labels and accepts rooms with missing equipment", async () => {
    const create = (equipment: string[]) =>
      http().post("/rooms").set("Cookie", admin.cookie).send({
        name: "New",
        location: "Floor 1",
        type: "study",
        capacity: 8,
        equipment,
      });
    expect((await create([]).expect(201)).body.equipment).toEqual([]);
    expect((await create(["wifi"]).expect(201)).body.equipment).toEqual(["wifi"]);
    expect(
      (await create(["Wi-Fi", "Power sockets", "Whiteboard"]).expect(201)).body
        .equipment,
    ).toEqual(["wifi", "power", "Whiteboard"]);
    await http()
      .patch(`/rooms/${meeting}`)
      .set("Cookie", admin.cookie)
      .send({ equipment: ["wifi"] })
      .expect(200);
  });
  it("applies disable policy to atomic JSON imports", async () => {
    await confirmed();
    const data = await db.room.findUniqueOrThrow({ where: { id: meeting } });
    const { id, name, type, capacity, location, equipment } = data;
    const result = await http()
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .send({
        rooms: [
          { id, name, type, capacity, location, equipment, active: false },
        ],
      });
    expect(result.status).toBe(201);
    expect(await db.booking.count({ where: { status: "confirmed" } })).toBe(0);
  });
  async function apiKey(
    scopes = ["bookings:read", "bookings:write", "rooms:read", "rooms:write"],
  ) {
    const response = await http()
      .post("/admin/api-keys")
      .set("Cookie", admin.cookie)
      .send({ name: "Integration", scopes, userId: student.id })
      .expect(201);
    return response.body.key as string;
  }
  it("uses the same four-hour duration, eligibility and quota through the public API", async () => {
    const key = await apiKey();
    const create = (endTime?: string) =>
      http()
        .post("/api/public/bookings")
        .auth(key, { type: "bearer" })
        .send({
          roomId: study,
          startTime: at(21, 8),
          ...(endTime ? { endTime } : {}),
        });
    await create(at(21, 11)).expect(400);
    const created = await create().expect(201);
    await approve(created.body.id).expect(200);
    expect(created.body.endTime).toBe("2026-04-21T11:00:00.000Z");
    const usage = await http()
      .get("/api/public/bookings/usage")
      .auth(key, { type: "bearer" })
      .expect(200);
    expect(usage.body.used.study).toBe(1);
    await book(study, at(21, 16)).expect(409);
    await http()
      .get(`/api/public/rooms/${study}/availability`)
      .auth(key, { type: "bearer" })
      .query({ date: "2026-04-21" })
      .expect(200);
    await http()
      .get("/api/public/booking-policy")
      .auth(key, { type: "bearer" })
      .expect(200);
    await http()
      .delete(`/api/public/bookings/${created.body.id}`)
      .auth(key, { type: "bearer" })
      .expect(200);
    await confirmed(study, at(21, 16));
  });
  it.each(["patch", "put", "delete", "csv"] as const)(
    "applies room cancellation through %s",
    async (method) => {
      const created = await confirmed();
      const r = await db.room.findUniqueOrThrow({ where: { id: meeting } });
      const data = {
        name: r.name,
        type: r.type,
        capacity: r.capacity,
        location: r.location,
        equipment: r.equipment,
        availableHours: r.availableHours,
        active: false,
      };
      if (method === "csv") {
        const text = `id,name,type,capacity,location,active,equipment\n${r.id},Meeting,meeting,8,Campus,false,"[""wifi"",""power""]"\n`;
        await http()
          .post("/rooms/import")
          .set("Cookie", admin.cookie)
          .attach("file", Buffer.from(text), "rooms.csv")
          .expect(201);
      } else {
        const key = await apiKey();
        const call = http()
          [method](`/api/public/rooms/${meeting}`)
          .auth(key, { type: "bearer" });
        if (method !== "delete")
          call.send(method === "put" ? data : { active: false });
        await call.expect(200);
      }
      expect(
        (await db.booking.findUniqueOrThrow({ where: { id: created.body.id } }))
          .status,
      ).toBe("cancelled");
    },
  );
  it("rolls back a complete import, including booking cancellations and events, on a later conflict", async () => {
    await confirmed(meeting, at(22));
    await confirmed(study, at(21, 12), other.cookie);
    now = new Date(at(21, 12));
    const first = await db.room.findUniqueOrThrow({ where: { id: meeting } });
    const second = await db.room.findUniqueOrThrow({ where: { id: study } });
    const before = {
      notifications: await db.notification.count(),
      logs: await db.auditLog.count(),
    };
    const received = vi.fn();
    const subscription = app.get(CampusChanges).changes.subscribe(received);
    try {
      await http()
        .post("/rooms/import")
        .set("Cookie", admin.cookie)
        .send([
          { ...first, active: false },
          { ...second, type: "meeting", active: false },
        ])
        .expect(409);
      expect(
        (await db.room.findUniqueOrThrow({ where: { id: meeting } })).active,
      ).toBe(true);
      expect(await db.booking.count({ where: { status: "confirmed" } })).toBe(
        2,
      );
      expect(await db.notification.count()).toBe(before.notifications);
      expect(await db.auditLog.count()).toBe(before.logs);
      expect(received).not.toHaveBeenCalled();
    } finally {
      subscription.unsubscribe();
    }
  });
  it("keeps legacy one-hour study bookings unchanged and counts them toward the new quota", async () => {
    const startsAt = new Date(at());
    const legacy = await db.booking.create({
      data: {
        userId: student.id,
        roomId: study,
        roomType: "study",
        policyVersion: 1,
        status: "confirmed",
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000),
      },
    });
    await book(study, at(21, 16)).expect(409);
    const result = await http()
      .get(`/rooms/${study}/availability`)
      .set("Cookie", other.cookie)
      .query({ date: "2026-04-21" })
      .expect(200);
    expect(
      result.body.slots.find((slot: { localStart: string }) =>
        slot.localStart.includes("T08:00"),
      ),
    ).toMatchObject({ available: true, bookable: true, remainingPlaces: 7 });
    expect(
      (await db.booking.findUniqueOrThrow({ where: { id: legacy.id } })).endsAt,
    ).toEqual(legacy.endsAt);
    await cancel(legacy.id).expect(200);
    await confirmed(study, at(21, 8));
  });
  it("finds a personal overlap with legacy history that started before the current week", async () => {
    await db.booking.create({
      data: {
        userId: student.id,
        roomId: study,
        roomType: "study",
        policyVersion: 1,
        status: "confirmed",
        startsAt: new Date("2026-04-19T20:00:00Z"),
        endsAt: new Date("2026-04-20T12:00:00Z"),
      },
    });
    const result = await book(meeting, at(20, 11)).expect(409);
    expect(result.body.code).toBe("STUDENT_BOOKING_OVERLAP");
    const availability = await http()
      .get(`/rooms/${meeting}/availability`)
      .set("Cookie", student.cookie)
      .query({ date: "2026-04-20" })
      .expect(200);
    expect(
      availability.body.slots.find((slot: { localStart: string }) =>
        slot.localStart.includes("T11:00"),
      ),
    ).toMatchObject({
      available: true,
      bookable: false,
      reason: "STUDENT_BOOKING_OVERLAP",
    });
  });
  it("keeps historical report counts under the original room type after a room changes type", async () => {
    await confirmed();
    now = new Date(at(21, 11));
    await http()
      .patch(`/rooms/${meeting}`)
      .set("Cookie", admin.cookie)
      .send({ type: "study" })
      .expect(200);
    const query = { from: at(21, 9), to: at(21, 15), type: "meeting" };
    const report = await http()
      .get("/analytics/campus")
      .set("Cookie", admin.cookie)
      .query(query)
      .expect(200);
    expect(report.body).toMatchObject({
      bookings: 1,
      confirmed: 1,
      occupiedHours: 1,
    });
    const activity = await http()
      .get(`/analytics/users/${student.id}`)
      .set("Cookie", admin.cookie)
      .query({ from: at(21, 9), to: at(21, 15) })
      .expect(200);
    expect(activity.body.patterns[0]).toMatchObject({
      type: "meeting",
      reservedHours: 1,
    });
    await http()
      .get(`/analytics/users/${other.id}`)
      .set("Cookie", student.cookie)
      .expect(403);
  });
  it("protects new intervals with SQL duration and personal-overlap constraints", async () => {
    const startsAt = new Date(at());
    const data = {
      userId: student.id,
      roomId: meeting,
      roomType: "meeting" as const,
      policyVersion: 3,
      status: "confirmed" as const,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3_600_000),
    };
    await db.booking.create({ data });
    await expect(
      db.booking.create({
        data: {
          ...data,
          roomId: study,
          roomType: "study",
          startsAt: new Date(at(21, 8)),
          endsAt: new Date(at(21, 12)),
        },
      }),
    ).rejects.toThrow();
    await expect(
      db.booking.create({
        data: { ...data, roomId: study, userId: other.id, roomType: "study" },
      }),
    ).rejects.toThrow();
  });
  it("preserves booking history if a revoked API key is physically deleted", async () => {
    const key = await apiKey();
    const created = await http()
      .post("/api/public/bookings")
      .auth(key, { type: "bearer" })
      .send({ roomId: meeting, startTime: at() })
      .expect(201);
    const booked = await db.booking.findUniqueOrThrow({
      where: { id: created.body.id },
    });
    await db.apiKey.delete({ where: { id: booked.apiKeyId! } });
    expect(
      await db.booking.findUnique({ where: { id: booked.id } }),
    ).toMatchObject({ apiKeyId: null, userId: student.id });
  });
  it("documents primitive Swagger queries and structured availability responses", async () => {
    const { body } = await http().get("/api/docs-json").expect(200);
    expect(
      body.paths["/bookings/usage"].get.responses["200"].content[
        "application/json"
      ].schema,
    ).toEqual({ $ref: "#/components/schemas/BookingUsageDto" });
    expect(
      body.paths["/rooms/{id}/availability"].get.responses["200"].content[
        "application/json"
      ].schema,
    ).toEqual({ $ref: "#/components/schemas/RoomAvailabilityDto" });
    expect(
      body.paths["/analytics/campus"].get.parameters.find(
        (p: { name: string }) => p.name === "from",
      ).schema.type,
    ).toBe("string");
  });
});
