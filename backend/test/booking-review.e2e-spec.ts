import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { Clock } from "../src/bookings/clock.service.js";
import { BookingReviewService } from "../src/bookings/booking-review.service.js";
import { sessionFixture } from "./fixtures.js";

const originalNow = new Date("2026-04-20T08:30:00Z");
const startsAt = "2026-04-21T09:00:00Z";

describe("Administrator booking review", () => {
  let app: INestApplication;
  let db: PrismaService;
  let now = originalNow;
  let admin: Awaited<ReturnType<typeof sessionFixture>>;
  let first: typeof admin;
  let second: typeof admin;
  let roomId: string;
  const http = () => request(app.getHttpServer());
  const submit = (cookie = first.cookie, room = roomId, time = startsAt) =>
    http().post("/bookings").set("Cookie", cookie).send({ roomId: room, startsAt: time });
  const approve = (id: string, cookie = admin.cookie) =>
    http().patch(`/bookings/${id}/approve`).set("Cookie", cookie);
  const reject = (id: string) => http().patch(`/bookings/${id}/reject`).set("Cookie", admin.cookie);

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
    now = originalNow;
    admin = await sessionFixture(db, "ADMIN");
    first = await sessionFixture(db);
    second = await sessionFixture(db);
    roomId = (
      await db.room.create({
        data: {
          name: "Review room",
          type: "meeting",
          capacity: 8,
          location: "Campus",
          equipment: ["wifi", "power"],
        },
      })
    ).id;
  });
  afterAll(() => app.close());

  it("accepts competing pending requests without reserving the room or consuming quota", async () => {
    for (const cookie of [first.cookie, second.cookie]) {
      const created = await submit(cookie).expect(201);
      expect(created.body.status).toBe("pending");
      const usage = await http().get("/bookings/usage").set("Cookie", cookie).expect(200);
      expect(usage.body.used.meeting).toBe(0);
    }
    const availability = await http()
      .get(`/rooms/${roomId}/availability`)
      .set("Cookie", first.cookie)
      .query({ date: "2026-04-21" })
      .expect(200);
    expect(
      availability.body.slots.find(
        (slot: { startsAt: string }) => slot.startsAt === new Date(startsAt).toISOString(),
      ),
    ).toMatchObject({ available: true, bookable: true });
    const requests = await http()
      .get("/bookings")
      .set("Cookie", admin.cookie)
      .query({ status: "pending" })
      .expect(200);
    expect(requests.body.total).toBe(2);
  });

  it("requires administrator approval and rejects competing requests only after confirmation", async () => {
    const a = await submit().expect(201);
    const b = await submit(second.cookie).expect(201);
    await approve(a.body.id, first.cookie).expect(403);
    const confirmed = await approve(a.body.id).expect(200);
    expect(confirmed.body).toMatchObject({ status: "confirmed", reviewedBy: admin.id });
    expect(await db.booking.findUnique({ where: { id: b.body.id } })).toMatchObject({
      status: "rejected",
      reviewReason: "slot.approved",
    });
    expect(await db.notification.count({ where: { userId: second.id, type: "booking.rejected" } })).toBe(1);
    expect(await db.notification.count({ where: { userId: first.id, type: "booking.confirmed" } })).toBe(1);
    const usage = await http().get("/bookings/usage").set("Cookie", first.cookie).expect(200);
    expect(usage.body.used.meeting).toBe(1);
    const report = await http()
      .get("/analytics/campus")
      .set("Cookie", admin.cookie)
      .query({ from: "2026-04-20T00:00:00Z", to: "2026-04-22T00:00:00Z" })
      .expect(200);
    expect(report.body).toMatchObject({ bookings: 1, confirmed: 1, cancelled: 0, cancellationRate: 0 });
    expect(report.body.daily).toEqual([{ date: "2026-04-21", bookings: 1, confirmed: 1, cancelled: 0 }]);
  });

  it("confirms exactly one winner when two administrators approve competing requests concurrently", async () => {
    const a = await submit().expect(201);
    const b = await submit(second.cookie).expect(201);
    const otherAdmin = await sessionFixture(db, "ADMIN");
    const results = await Promise.all([approve(a.body.id), approve(b.body.id, otherAdmin.cookie)]);
    expect(results.map((result) => result.status).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(await db.booking.count({ where: { status: "confirmed" } })).toBe(1);
    expect(await db.booking.count({ where: { status: "rejected" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "booking.approved" } })).toBe(1);
  });

  it("checks the daily quota again at approval without rejecting unrelated pending requests", async () => {
    const a = await submit().expect(201);
    const b = await submit(first.cookie, roomId, "2026-04-21T12:00:00Z").expect(201);
    await approve(a.body.id).expect(200);
    expect((await approve(b.body.id).expect(409)).body.code).toBe("DAILY_BOOKING_LIMIT");
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.body.id } })).status).toBe("pending");
  });

  it("rejects a duplicate request from the same student but permits another student", async () => {
    await submit().expect(201);
    expect((await submit().expect(409)).body.code).toBe("BOOKING_REQUEST_EXISTS");
    await submit(second.cookie).expect(201);
  });

  it("does not duplicate notifications when approval or rejection is repeated", async () => {
    const a = await submit().expect(201);
    await approve(a.body.id).expect(200);
    const afterApproval = await db.notification.count();
    await approve(a.body.id).expect(200);
    expect(await db.notification.count()).toBe(afterApproval);
    const b = await submit(second.cookie, roomId, "2026-04-22T09:00:00Z").expect(201);
    await reject(b.body.id).expect(200);
    const afterRejection = await db.notification.count();
    await reject(b.body.id).expect(200);
    expect(await db.notification.count()).toBe(afterRejection);
    await approve(b.body.id).expect(409);
  });

  it("expires unreviewed requests without consuming quota or producing duplicate notifications", async () => {
    const a = await submit().expect(201);
    now = new Date(startsAt);
    expect(await app.get(BookingReviewService).expire()).toBe(1);
    expect(await db.booking.findUnique({ where: { id: a.body.id } })).toMatchObject({
      status: "rejected",
      reviewReason: "request.expired",
    });
    const count = await db.notification.count();
    expect(await app.get(BookingReviewService).expire()).toBe(0);
    expect(await db.notification.count()).toBe(count);
    const usage = await http().get("/bookings/usage").set("Cookie", first.cookie).expect(200);
    expect(usage.body.used.meeting).toBe(0);
  });

  it("allows cancellation of a pending request and a later new request", async () => {
    const a = await submit().expect(201);
    await http().patch(`/bookings/${a.body.id}/cancel`).set("Cookie", first.cookie).expect(200);
    const b = await submit().expect(201);
    await approve(b.body.id).expect(200);
  });

  it("rechecks the student's current account status at approval", async () => {
    const a = await submit().expect(201);
    await db.user.update({ where: { id: first.id }, data: { status: "SUSPENDED" } });
    await approve(a.body.id).expect(403);
    expect((await db.booking.findUniqueOrThrow({ where: { id: a.body.id } })).status).toBe("pending");
  });

  async function studyRoom(capacity = 4) {
    return db.room.create({
      data: {
        name: "Shared study room",
        type: "study",
        capacity,
        location: "Campus",
        equipment: ["wifi", "power"],
      },
    });
  }
  async function availability(room: string, cookie = second.cookie) {
    return http()
      .get(`/rooms/${room}/availability`)
      .set("Cookie", cookie)
      .query({ date: "2026-04-21" })
      .expect(200);
  }

  it("reserves one study place per approval and keeps other requests pending until full", async () => {
    const room = await studyRoom();
    const owners = [
      first,
      second,
      await sessionFixture(db),
      await sessionFixture(db),
      await sessionFixture(db),
    ];
    const requests = [];
    for (const owner of owners)
      requests.push((await submit(owner.cookie, room.id, "2026-04-21T07:00:00Z").expect(201)).body);
    await approve(requests[0].id).expect(200);
    expect((await availability(room.id)).body.slots[0]).toMatchObject({
      remainingPlaces: 3,
      available: true,
      bookable: true,
    });
    expect(await db.booking.count({ where: { roomId: room.id, status: "pending" } })).toBe(4);
    for (const request of requests.slice(1, 4)) await approve(request.id).expect(200);
    expect(await db.booking.count({ where: { roomId: room.id, status: "confirmed" } })).toBe(4);
    expect((await db.booking.findUniqueOrThrow({ where: { id: requests[4].id } })).status).toBe("rejected");
    expect((await availability(room.id, owners[4].cookie)).body.slots[0]).toMatchObject({
      remainingPlaces: 0,
      available: false,
    });
    await http().patch(`/bookings/${requests[0].id}/cancel`).set("Cookie", first.cookie).expect(200);
    expect((await availability(room.id, owners[4].cookie)).body.slots[0]).toMatchObject({
      remainingPlaces: 1,
      bookable: true,
    });
    const replacement = await submit(owners[4].cookie, room.id, "2026-04-21T07:00:00Z").expect(201);
    await approve(replacement.body.id).expect(200);
  });

  it("cannot overbook the last study place during concurrent approvals or capacity edits", async () => {
    const room = await studyRoom(2);
    const a = await submit(first.cookie, room.id, "2026-04-21T07:00:00Z").expect(201);
    const b = await submit(second.cookie, room.id, "2026-04-21T07:00:00Z").expect(201);
    const third = await sessionFixture(db);
    const c = await submit(third.cookie, room.id, "2026-04-21T07:00:00Z").expect(201);
    await approve(a.body.id).expect(200);
    const results = await Promise.all([approve(b.body.id), approve(c.body.id)]);
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([200, 409]);
    expect(await db.booking.count({ where: { roomId: room.id, status: "confirmed" } })).toBe(2);
    const lowered = await http()
      .patch(`/rooms/${room.id}`)
      .set("Cookie", admin.cookie)
      .send({ capacity: 1 })
      .expect(409);
    expect(lowered.body.code).toBe("ROOM_CAPACITY_CONFLICT");
    await http().patch(`/rooms/${room.id}`).set("Cookie", admin.cookie).send({ capacity: 3 }).expect(200);
    expect((await availability(room.id, third.cookie)).body.slots[0].remainingPlaces).toBe(1);
  });

  it.each(["2026-04-21T08:30:00Z", "2026-04-21T08:45:00Z"])(
    "late cancellation at %s releases the room but blocks both types for the campus day",
    async (instant) => {
      const request = await submit().expect(201);
      await approve(request.body.id).expect(200);
      const study = await studyRoom();
      const pending = await submit(first.cookie, study.id, "2026-04-21T11:00:00Z").expect(201);
      now = new Date(instant);
      const cancelled = await http()
        .patch(`/bookings/${request.body.id}/cancel`)
        .set("Cookie", first.cookie)
        .expect(200);
      expect(cancelled.body.cancellationReason).toBe("student.cancelled_late");
      const free = await availability(roomId);
      expect(
        free.body.slots.find((s: { startsAt: string }) => s.startsAt === new Date(startsAt).toISOString()),
      ).toMatchObject({ remainingPlaces: 1, bookable: true });
      expect((await submit(first.cookie, roomId, "2026-04-21T12:00:00Z").expect(409)).body.code).toBe(
        "BOOKING_DAY_BLOCKED",
      );
      expect((await submit(first.cookie, study.id, "2026-04-21T15:00:00Z").expect(409)).body.code).toBe(
        "BOOKING_DAY_BLOCKED",
      );
      expect((await approve(pending.body.id).expect(409)).body.code).toBe("BOOKING_DAY_BLOCKED");
      const usage = await http().get("/bookings/usage").set("Cookie", first.cookie).expect(200);
      expect(usage.body).toMatchObject({ used: { meeting: 1 }, remaining: { meeting: 2 } });
      expect(usage.body.days.find((day: { date: string }) => day.date === "2026-04-21").blocked).toBe(true);
      const blocked = await availability(study.id, first.cookie);
      expect(blocked.body.slots[0]).toMatchObject({
        available: true,
        bookable: false,
        reason: "BOOKING_DAY_BLOCKED",
      });
      await submit(first.cookie, roomId, "2026-04-22T09:00:00Z").expect(201);
      const otherRequest = await submit(second.cookie).expect(201);
      await approve(otherRequest.body.id).expect(200);
    },
  );

  it("restores quota more than thirty minutes before the start", async () => {
    const request = await submit().expect(201);
    await approve(request.body.id).expect(200);
    now = new Date("2026-04-21T08:29:59.999Z");
    await http().patch(`/bookings/${request.body.id}/cancel`).set("Cookie", first.cookie).expect(200);
    const usage = await http().get("/bookings/usage").set("Cookie", first.cookie).expect(200);
    expect(usage.body.used.meeting).toBe(0);
    await submit().expect(201);
  });

  it.each(["pending", "administrator"])("does not penalize a %s cancellation", async (kind) => {
    const request = await submit().expect(201);
    if (kind === "administrator") await approve(request.body.id).expect(200);
    now = new Date("2026-04-21T08:45:00Z");
    await http()
      .patch(`/bookings/${request.body.id}/cancel`)
      .set("Cookie", kind === "pending" ? first.cookie : admin.cookie)
      .expect(200);
    const usage = await http().get("/bookings/usage").set("Cookie", first.cookie).expect(200);
    expect(usage.body.used.meeting).toBe(0);
    expect(usage.body.days.every((day: { blocked: boolean }) => !day.blocked)).toBe(true);
    await submit().expect(201);
  });

  it("keeps all ongoing study seats valid on disable while cancelling future requests and bookings", async () => {
    const room = await studyRoom();
    const running = [];
    for (const owner of [first, second]) {
      const request = await submit(owner.cookie, room.id, "2026-04-21T07:00:00Z").expect(201);
      await approve(request.body.id).expect(200);
      running.push(request.body.id);
    }
    const future = await submit(first.cookie, room.id, "2026-04-22T07:00:00Z").expect(201);
    await approve(future.body.id).expect(200);
    const pending = await submit(second.cookie, room.id, "2026-04-22T07:00:00Z").expect(201);
    now = new Date("2026-04-21T08:00:00Z");
    await http().delete(`/rooms/${room.id}`).set("Cookie", admin.cookie).expect(200);
    expect(await db.booking.count({ where: { id: { in: running }, status: "confirmed" } })).toBe(2);
    expect(
      await db.booking.count({
        where: {
          id: { in: [future.body.id, pending.body.id] },
          status: "cancelled",
          cancellationReason: "room.disabled",
        },
      }),
    ).toBe(2);
    expect(
      await db.notification.count({
        where: { type: "booking.cancelled", targetId: { in: [future.body.id, pending.body.id] } },
      }),
    ).toBe(2);
    expect((await db.room.findUniqueOrThrow({ where: { id: room.id } })).active).toBe(false);
    const usage = await http().get("/bookings/usage").set("Cookie", first.cookie).expect(200);
    expect(usage.body.used.study).toBe(1);
    expect(usage.body.days.every((day: { blocked: boolean }) => !day.blocked)).toBe(true);
  });

  it("enforces fixed study hours in the API and database while retaining legacy intervals", async () => {
    const room = await studyRoom();
    for (const start of ["2026-04-21T07:00:00Z", "2026-04-21T11:00:00Z", "2026-04-21T15:00:00Z"])
      await submit(first.cookie, room.id, start).expect(201);
    expect((await submit(first.cookie, room.id, "2026-04-21T09:00:00Z").expect(400)).body.code).toBe(
      "STUDY_SESSION_REQUIRED",
    );
    const values = {
      userId: second.id,
      roomId: room.id,
      roomType: "study" as const,
      startsAt: new Date("2026-04-22T09:00:00Z"),
      endsAt: new Date("2026-04-22T13:00:00Z"),
    };
    await expect(db.booking.create({ data: { ...values, policyVersion: 3 } })).rejects.toThrow();
    await db.booking.create({ data: { ...values, policyVersion: 2, status: "confirmed" } });
    expect((await db.booking.findFirstOrThrow({ where: { userId: second.id } })).startsAt).toEqual(
      values.startsAt,
    );
  });

  it("protects the first administrator even when another approved administrator exists", async () => {
    await db.user.update({ where: { id: admin.id }, data: { isPrimaryAdmin: true } });
    const otherAdmin = await sessionFixture(db, "ADMIN");
    await http().delete(`/admin/users/${admin.id}`).set("Cookie", otherAdmin.cookie).expect(403);
    await http().patch(`/admin/users/${admin.id}/suspend`).set("Cookie", otherAdmin.cookie).expect(403);
    await http()
      .patch(`/admin/users/${admin.id}/role`)
      .set("Cookie", otherAdmin.cookie)
      .send({ role: "STUDENT" })
      .expect(403);
    expect(await db.user.findUnique({ where: { id: admin.id } })).toMatchObject({
      role: "ADMIN",
      status: "APPROVED",
      isPrimaryAdmin: true,
    });
  });

  it.each(["PENDING", "SUSPENDED", "REJECTED"] as const)(
    "does not promote a %s student through the API",
    async (status) => {
      await db.user.update({ where: { id: first.id }, data: { status } });
      for (const suffix of ["", "/role"])
        await http()
          .patch(`/admin/users/${first.id}${suffix}`)
          .set("Cookie", admin.cookie)
          .send({ role: "ADMIN" })
          .expect(409);
      expect((await db.user.findUniqueOrThrow({ where: { id: first.id } })).role).toBe("STUDENT");
    },
  );
});
