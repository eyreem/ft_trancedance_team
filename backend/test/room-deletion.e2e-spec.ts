import { randomUUID } from "node:crypto";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { CampusChanges } from "../src/bookings/campus-changes.js";
import { PrismaService } from "../src/prisma.service.js";
import { sessionFixture } from "./fixtures.js";

const roomData = {
  name: "Room A",
  type: "meeting" as const,
  capacity: 6,
  location: "First floor",
  equipment: ["wifi"],
};
const HOUR = 3_600_000;

describe("Permanent room deletion", () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: Awaited<ReturnType<typeof sessionFixture>>;
  let student: typeof admin;
  let roomId: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
  });
  beforeEach(async () => {
    admin = await sessionFixture(db, "ADMIN");
    student = await sessionFixture(db);
    roomId = (await db.room.create({ data: roomData })).id;
  });
  afterAll(() => app?.close());

  const http = () => request(app.getHttpServer());
  const remove = (id = roomId, cookie = admin.cookie) =>
    http().delete(`/rooms/${id}/permanent`).set("Cookie", cookie);
  const get = (path: string, cookie = admin.cookie) => http().get(path).set("Cookie", cookie);
  const book = (offset: number, status: "confirmed" | "pending" = "confirmed") =>
    db.booking.create({
      data: {
        roomId,
        userId: student.id,
        roomType: "meeting",
        // Old-policy rows may start at any minute, so tests do not depend on the hour.
        policyVersion: 1,
        status,
        startsAt: new Date(Date.now() + offset),
        endsAt: new Date(Date.now() + offset + HOUR),
      },
    });
  const addFile = () =>
    db.roomFile.create({
      data: { roomId, name: "a.pdf", type: "application/pdf", size: 1, content: new Uint8Array([1]) },
    });

  it("allows only approved administrators", async () => {
    await http().delete(`/rooms/${roomId}/permanent`).expect(401);
    await remove(roomId, student.cookie).expect(403);
    const suspended = await sessionFixture(db, "ADMIN", "SUSPENDED");
    await remove(roomId, suspended.cookie).expect(403);
    await remove().set("Origin", "https://evil.example").expect(403);
    await get(`/rooms/${roomId}`).expect(200);
  });

  it("hides the room everywhere, erases its files and cannot be repeated", async () => {
    const file = await addFile();
    expect((await remove().expect(200)).body).toEqual({ id: roomId });

    await get(`/rooms/${roomId}`).expect(404);
    await get(`/rooms/${roomId}/files`).expect(404);
    await get(`/rooms/${roomId}/files/${file.id}`).expect(404);
    expect((await get("/rooms").expect(200)).body).toEqual([]);
    expect((await get("/rooms", student.cookie).expect(200)).body).toEqual([]);
    expect((await get("/rooms/search").expect(200)).body.total).toBe(0);
    expect((await get("/rooms/export?format=json").expect(200)).body).toEqual([]);
    expect(await db.roomFile.count()).toBe(0);
    await remove().expect(404);
    await remove(randomUUID()).expect(404);
  });

  it("cannot be edited, re-enabled, booked or re-imported afterwards", async () => {
    await remove().expect(200);
    await http()
      .patch(`/rooms/${roomId}`)
      .set("Cookie", admin.cookie)
      .send({ active: true })
      .expect(404);
    await http().delete(`/rooms/${roomId}`).set("Cookie", admin.cookie).expect(404);
    await http()
      .post("/bookings")
      .set("Cookie", student.cookie)
      .send({ roomId, startsAt: new Date(Date.now() + HOUR).toISOString() })
      .expect(404);
    const result = await http()
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .send([{ ...roomData, name: "New" }, { ...roomData, id: roomId }]);
    expect(result.status).toBe(400);
    expect(result.body.details[0].rule).toBe("deleted");
    expect(await db.room.count()).toBe(1);
  });

  it("refuses while a booking is running and changes nothing", async () => {
    await book(-HOUR / 2);
    const future = await book(48 * HOUR);
    await addFile();
    expect((await remove().expect(409)).body.code).toBe("ROOM_HAS_ACTIVE_BOOKING");
    await get(`/rooms/${roomId}`).expect(200);
    expect(await db.roomFile.count()).toBe(1);
    expect((await db.booking.findUniqueOrThrow({ where: { id: future.id } })).status).toBe(
      "confirmed",
    );
  });

  it("cancels future bookings, tells the student and keeps the history", async () => {
    const past = await book(-72 * HOUR);
    const confirmed = await book(48 * HOUR);
    const pending = await book(72 * HOUR, "pending");
    const otherAdmin = await sessionFixture(db, "ADMIN");
    const events: unknown[] = [];
    const subscription = app.get(CampusChanges).changes.subscribe((event) => events.push(event));
    try {
      await remove().expect(200);
    } finally {
      subscription.unsubscribe();
    }
    expect((await db.booking.findUniqueOrThrow({ where: { id: past.id } })).status).toBe(
      "confirmed",
    );
    for (const { id } of [confirmed, pending]) {
      expect(await db.booking.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: "cancelled",
        cancellationReason: "room.deleted",
        cancelledBy: admin.id,
      });
      expect(events).toContainEqual(
        expect.objectContaining({ kind: "booking.cancelled", bookingId: id }),
      );
    }
    expect(events).toContainEqual({ kind: "room.changed", roomId });
    expect(
      await db.notification.count({ where: { userId: student.id, type: "booking.cancelled" } }),
    ).toBe(2);
    expect(
      await db.notification.findFirst({ where: { userId: otherAdmin.id, type: "room.deleted" } }),
    ).toMatchObject({ targetId: null, data: { roomName: "Room A", cancelledCount: 2 } });
    expect(
      await db.auditLog.findFirst({ where: { action: "room.deleted", targetId: roomId } }),
    ).toMatchObject({ actorId: admin.id, after: { cancelledCount: 2, deletedFiles: 0 } });

    const booking = await get(`/bookings/${past.id}`, student.cookie).expect(200);
    expect(booking.body.room.name).toBe("Room A");
    expect(booking.body.room).not.toHaveProperty("deletedAt");
  });

  it("keeps used deleted rooms in past reports and drops unused ones", async () => {
    const unused = await db.room.create({ data: { ...roomData, name: "Unused" } });
    await book(-72 * HOUR);
    await remove().expect(200);
    await remove(unused.id).expect(200);
    const day = (offset: number) => new Date(Date.now() + offset).toISOString();
    const report = await get(
      `/analytics/campus?from=${day(-120 * HOUR)}&to=${day(24 * HOUR)}`,
    ).expect(200);
    expect(report.body.byRoom.map((room: { name: string }) => room.name)).toEqual(["Room A"]);
    expect(report.body.confirmed).toBe(1);
  });

  it("deletes once when two administrators try together", async () => {
    const results = await Promise.all([remove(), remove()]);
    expect(results.map((result) => result.status).sort((a, b) => a - b)).toEqual([200, 404]);
    expect(await db.auditLog.count({ where: { action: "room.deleted" } })).toBe(1);
  });
});
