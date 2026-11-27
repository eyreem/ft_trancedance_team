import { BookingsService } from "../src/bookings/bookings.service.js";
import { CampusChanges } from "../src/bookings/campus-changes.js";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { Clock } from "../src/bookings/clock.service.js";
import { sessionFixture } from "./fixtures.js";

const NOW = new Date("2026-11-15T10:30:00Z");
const START = "2026-11-16T10:00:00Z";

describe("M4 bookings, permissions and concurrency", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let student: Awaited<ReturnType<typeof sessionFixture>>;
  let other: typeof student;
  let admin: typeof student;
  let roomId: string;
  let now: Date;
  const book = (cookie: string, startsAt = START, targetRoom = roomId) =>
    request(app.getHttpServer())
      .post("/bookings")
      .set("Cookie", cookie)
      .send({ roomId: targetRoom, startsAt });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock)
      .useValue({ now: () => new Date(now) })
      .compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => {
    now = NOW;
    student = await sessionFixture(prisma);
    other = await sessionFixture(prisma);
    admin = await sessionFixture(prisma, "ADMIN");
    roomId = (
      await prisma.room.create({
        data: {
          name: "Room A",
          type: "study",
          capacity: 6,
          location: "Floor 1",
        },
      })
    ).id;
  });
  afterAll(async () => {
    await app?.close();
  });

  it("persists a one-hour booking for the authenticated student", async () => {
    const response = await book(student.cookie).expect(201);
    expect(response.body).toMatchObject({
      userId: student.id,
      roomId,
      status: "confirmed",
      startsAt: "2026-11-16T10:00:00.000Z",
      endsAt: "2026-11-16T11:00:00.000Z",
    });
    expect(await prisma.booking.count()).toBe(1);
  });

  it("publishes committed bookings and cancellations exactly once", async () => {
    const receive = vi.fn();
    const subscription = app.get(CampusChanges).changes.subscribe(receive);
    try {
      const created = await book(student.cookie).expect(201);
      const bookingId: string = created.body.id;
      await book(other.cookie).expect(409);
      for (let attempt = 0; attempt < 2; attempt++) {
        await request(app.getHttpServer())
          .patch(`/bookings/${bookingId}/cancel`)
          .set("Cookie", student.cookie)
          .expect(200);
      }
      expect(
        receive.mock.calls.filter(([event]) =>
          event.kind.startsWith("booking."),
        ),
      ).toEqual([
        [{ kind: "booking.created", bookingId, roomId, userId: student.id }],
        [{ kind: "booking.cancelled", bookingId, roomId, userId: student.id }],
      ]);
    } finally {
      subscription.unsubscribe();
    }
  });

  it("requires an approved student and rejects caller-supplied ownership", async () => {
    await book("").expect(401);
    await book(admin.cookie).expect(403);
    const pending = await sessionFixture(prisma, "STUDENT", "PENDING");
    await book(pending.cookie).expect(403);
    await request(app.getHttpServer())
      .post("/bookings")
      .set("Cookie", student.cookie)
      .send({ roomId, startsAt: START, userId: other.id })
      .expect(400);
    expect(await prisma.booking.count()).toBe(0);
  });

  it.each([
    "bad",
    "2026-11-16T10:00:00",
    "2026-11-16T10:30:00Z",
    "2026-11-14T10:00:00Z",
    "2026-12-01T10:00:00Z",
    "2026-02-30T10:00:00Z",
  ])("rejects invalid booking time %s", async (start) => {
    await book(student.cookie, start).expect(400);
    expect(await prisma.booking.count()).toBe(0);
  });

  it("rejects missing and disabled rooms", async () => {
    await book(
      student.cookie,
      START,
      "00000000-0000-4000-8000-000000000001",
    ).expect(404);
    await prisma.room.update({
      where: { id: roomId },
      data: { active: false },
    });
    await book(student.cookie).expect(409);
  });

  it("allows exactly one winner for two simultaneous requests to the same slot", async () => {
    const responses = await Promise.all([
      book(student.cookie),
      book(other.cookie),
    ]);
    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    expect(responses.find((r) => r.status === 409)?.body.code).toBe(
      "SLOT_UNAVAILABLE",
    );
    expect(await prisma.booking.count({ where: { status: "confirmed" } })).toBe(
      1,
    );
  });

  it("never exceeds two upcoming bookings under simultaneous requests", async () => {
    const responses = await Promise.all(
      [10, 11, 12, 13, 14].map((hour) =>
        book(student.cookie, `2026-11-16T${hour}:00:00Z`),
      ),
    );
    expect(responses.filter((r) => r.status === 201)).toHaveLength(2);
    expect(
      responses.filter((r) => r.body.code === "BOOKING_LIMIT_REACHED"),
    ).toHaveLength(3);
    expect(
      await prisma.booking.count({
        where: { userId: student.id, status: "confirmed" },
      }),
    ).toBe(2);
  });

  it("keeps duplicate submissions from creating duplicate bookings", async () => {
    const responses = await Promise.all([
      book(student.cookie),
      book(student.cookie),
    ]);
    expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    expect(await prisma.booking.count()).toBe(1);
  });

  it("frees the slot and student quota on cancellation; repeat cancellation is harmless", async () => {
    const first = await book(student.cookie).expect(201);
    await book(student.cookie, "2026-11-16T11:00:00Z").expect(201);
    await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", student.cookie)
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", student.cookie)
      .expect(200);
    await book(other.cookie).expect(201);
    await book(student.cookie, "2026-11-16T12:00:00Z").expect(201);
    expect(await prisma.booking.count({ where: { status: "cancelled" } })).toBe(
      1,
    );
  });

  it("rejects cancellation by another student and after the start", async () => {
    const first = await book(student.cookie).expect(201);
    await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", other.cookie)
      .expect(404);
    now = new Date(START);
    await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", student.cookie)
      .expect(409);
    await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", admin.cookie)
      .expect(409);
  });

  it("allows an approved admin to cancel a future booking", async () => {
    const first = await book(student.cookie).expect(201);
    const result = await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(result.body.status).toBe("cancelled");
  });

  it("shows own bookings to students, global bookings to admins, and applies filters", async () => {
    await book(student.cookie).expect(201);
    await book(other.cookie, "2026-11-16T11:00:00Z").expect(201);
    const own = await request(app.getHttpServer())
      .get("/bookings?period=upcoming")
      .set("Cookie", student.cookie)
      .expect(200);
    expect(own.body.total).toBe(1);
    expect(own.body.items[0].userId).toBe(student.id);
    await request(app.getHttpServer())
      .get(`/bookings?userId=${other.id}`)
      .set("Cookie", student.cookie)
      .expect(403);
    const global = await request(app.getHttpServer())
      .get("/bookings?pageSize=1&page=2")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(global.body.total).toBe(2);
    expect(global.body.items).toHaveLength(1);
    const filtered = await request(app.getHttpServer())
      .get(
        `/bookings?roomId=${roomId}&from=2026-11-16T10:30:00Z&to=2026-11-17T00:00:00Z`,
      )
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.items[0].userId).toBe(other.id);
    await request(app.getHttpServer())
      .get("/bookings?pageSize=1000")
      .set("Cookie", admin.cookie)
      .expect(400);
  });

  it("does not count past bookings against the upcoming limit", async () => {
    await prisma.booking.create({
      data: {
        userId: student.id,
        roomId,
        startsAt: new Date("2026-11-14T10:00:00Z"),
        endsAt: new Date("2026-11-14T11:00:00Z"),
      },
    });
    await book(student.cookie).expect(201);
    await book(student.cookie, "2026-11-16T11:00:00Z").expect(201);
    const past = await request(app.getHttpServer())
      .get("/bookings?period=past")
      .set("Cookie", student.cookie)
      .expect(200);
    expect(past.body.total).toBe(1);
  });

  it("serializes overlapping API bookings and blocks every affected student slot", async () => {
    const key = await prisma.apiKey.create({
      data: {
        name: "test",
        keyHash: "test-key",
        userId: other.id,
        scopes: ["bookings:write"],
      },
    });
    const service = app.get(BookingsService);
    const reserve = () =>
      service.createForApiKey(key.id, {
        roomId,
        startTime: "2026-11-16T10:00:00Z",
        endTime: "2026-11-16T11:00:00Z",
      });
    const results = await Promise.allSettled([reserve(), reserve()]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.find((result) => result.status === "rejected"),
    ).toMatchObject({
      reason: { status: 409 },
    });
    await book(student.cookie).expect(409);
    const { body } = await request(app.getHttpServer())
      .get(`/rooms/${roomId}/availability?date=2026-11-16`)
      .set("Cookie", student.cookie)
      .expect(200);
    expect(
      body.slots
        .filter((slot: { available: boolean }) => !slot.available)
        .map((slot: { startsAt: string }) => slot.startsAt),
    ).toEqual(["2026-11-16T10:00:00.000Z"]);
    await book(student.cookie, "2026-11-16T12:00:00Z").expect(201);
    await expect(
      service.createForApiKey(key.id, {
        roomId,
        startTime: "2026-11-16T12:00:00Z",
        endTime: "2026-11-16T13:00:00Z",
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("reports occupied availability and releases it after cancellation", async () => {
    const first = await book(student.cookie).expect(201);
    const path = `/rooms/${roomId}/availability?date=2026-11-16`;
    const before = await request(app.getHttpServer())
      .get(path)
      .set("Cookie", other.cookie)
      .expect(200);
    expect(
      before.body.slots.find(
        (s: { startsAt: string }) => s.startsAt === first.body.startsAt,
      ).available,
    ).toBe(false);
    await request(app.getHttpServer())
      .patch(`/bookings/${first.body.id}/cancel`)
      .set("Cookie", student.cookie)
      .expect(200);
    const after = await request(app.getHttpServer())
      .get(path)
      .set("Cookie", other.cookie)
      .expect(200);
    expect(
      after.body.slots.every((s: { available: boolean }) => s.available),
    ).toBe(true);
  });

  it("preserves existing bookings when disabling a room and rejects later ones", async () => {
    await book(student.cookie).expect(201);
    await request(app.getHttpServer())
      .delete(`/rooms/${roomId}`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(await prisma.booking.count({ where: { status: "confirmed" } })).toBe(
      1,
    );
    await book(other.cookie, "2026-11-16T11:00:00Z").expect(409);
  });

  it("serializes room deactivation with booking creation", async () => {
    const [booking, disabled] = await Promise.all([
      book(student.cookie),
      request(app.getHttpServer())
        .delete(`/rooms/${roomId}`)
        .set("Cookie", admin.cookie),
    ]);
    expect(disabled.status).toBe(200);
    expect([201, 409]).toContain(booking.status);
    expect(
      (await prisma.room.findUniqueOrThrow({ where: { id: roomId } })).active,
    ).toBe(false);
    await book(other.cookie, "2026-11-16T11:00:00Z").expect(409);
  });

  it("enforces uniqueness and one-hour duration even for direct database writes", async () => {
    await book(student.cookie).expect(201);
    await expect(
      prisma.booking.create({
        data: {
          userId: other.id,
          roomId,
          startsAt: new Date(START),
          endsAt: new Date("2026-11-16T11:00:00Z"),
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.booking.create({
        data: {
          userId: other.id,
          roomId,
          startsAt: new Date("2026-11-16T12:00:00Z"),
          endsAt: new Date("2026-11-16T14:00:00Z"),
        },
      }),
    ).rejects.toThrow();
  });

  it("books both repeated-hour instants separately, each exactly 60 minutes", async () => {
    now = new Date("2026-02-14T00:00:00Z");
    const one = await book(student.cookie, "2026-02-15T02:00:00+01:00").expect(
      201,
    );
    const two = await book(student.cookie, "2026-02-15T02:00:00+00:00").expect(
      201,
    );
    expect(one.body.startsAt).not.toBe(two.body.startsAt);
    expect(Date.parse(one.body.endsAt) - Date.parse(one.body.startsAt)).toBe(
      3600000,
    );
  });
});
