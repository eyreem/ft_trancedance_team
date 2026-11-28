import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { io, type Socket } from "socket.io-client";
import request from "supertest";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { Clock } from "../src/bookings/clock.service.js";
import { sessionFixture } from "./fixtures.js";

const from = "2026-11-17T10:00:00Z";
const to = "2026-11-17T12:00:00Z";
const range = { from, to };

describe("M5 campus features", () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: string, student: string, other: string, roomId: string;
  let url: string;
  const sockets: Socket[] = [];
  const http = () => request(app.getHttpServer());
  const book = (cookie: string, startsAt = from) =>
    http().post("/bookings").set("Cookie", cookie).send({ roomId, startsAt });
  async function approved(cookie: string, startsAt = from) {
    const created = await book(cookie, startsAt).expect(201);
    return http().patch(`/bookings/${created.body.id}/approve`).set("Cookie", admin).expect(200);
  }
  const availability = () =>
    http()
      .get(`/rooms/${roomId}/availability`)
      .set("Cookie", student)
      .query({ date: from.slice(0, 10) });
  function client(cookie: string) {
    const socket = io(url, {
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ["websocket"],
      extraHeaders: { Cookie: cookie },
    });
    sockets.push(socket);
    return socket;
  }
  function next(socket: Socket, event: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Missing " + event)),
        3000,
      );
      socket.once(event, (value) => {
        clearTimeout(timeout);
        resolve(value);
      });
    });
  }
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock)
      .useValue({ now: () => new Date("2026-11-16T09:30:00Z") })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    url = await app.getUrl();
    db = app.get(PrismaService);
  });
  beforeEach(async () => {
    admin = (await sessionFixture(db, "ADMIN")).cookie;
    student = (await sessionFixture(db)).cookie;
    other = (await sessionFixture(db)).cookie;
    roomId = (
      await db.room.create({
        data: {
          name: "Lab",
          capacity: 3,
          location: "A",
          type: "meeting",
          equipment: ["wifi", "power"],
        },
      })
    ).id;
  });
  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });
  afterAll(() => app.close());

  it("authenticates two clients, publishes committed writes and resynchronizes after a missed cancellation", async () => {
    const a = client(student),
      b = client(admin),
      bad = client("sid=missing");
    const ready = Promise.all([
      next(a, "campus.sync"),
      next(b, "campus.sync"),
      next(bad, "connect_error"),
    ]);
    a.connect();
    b.connect();
    bad.connect();
    await ready;
    expect(bad.connected).toBe(false);
    expect(await a.timeout(2000).emitWithAck("room.watch", "missing")).toEqual({
      ok: false,
    });
    expect(await a.timeout(2000).emitWithAck("room.watch", roomId)).toEqual({
      ok: true,
    });
    const updates: unknown[] = [];
    const privateEvents: unknown[] = [];
    b.on("admin.changed", (e) => updates.push(e));
    a.on("admin.changed", (e) => privateEvents.push(e));
    const listeners = Promise.all([
      next(a, "availability.changed"),
      next(b, "admin.changed"),
    ]);
    const booking = await approved(student);
    await listeners;
    a.disconnect();
    await book(other).expect(409);
    const cancelled = next(b, "admin.changed");
    await http()
      .patch(`/bookings/${booking.body.id}/cancel`)
      .set("Cookie", student)
      .expect(200);
    await cancelled;
    const sync = next(a, "campus.sync");
    a.connect();
    await sync;
    const snapshot = await availability().expect(200);
    expect(
      snapshot.body.slots.find(
        (s: { startsAt: string }) =>
          s.startsAt === new Date(from).toISOString(),
      ).available,
    ).toBe(true);
    expect(updates).toEqual(
      ["booking.created", "booking.updated", "booking.cancelled"].map((kind) => ({
        kind,
        roomId,
        bookingId: booking.body.id,
        userId: expect.any(String),
      })),
    );
    expect(privateEvents).toEqual([]);
  });

  it("separates room subscriptions from administrative updates", async () => {
    const hidden = await db.room.create({
      data: {
        name: "Closed",
        capacity: 4,
        location: "B",
        type: "meeting",
        active: false,
      },
    });
    const viewer = client(student),
      manager = client(admin);
    const ready = Promise.all([
      next(viewer, "campus.sync"),
      next(manager, "campus.sync"),
    ]);
    viewer.connect();
    manager.connect();
    await ready;
    expect(
      await viewer.timeout(2000).emitWithAck("room.watch", hidden.id),
    ).toEqual({ ok: false });
    expect(
      await viewer.timeout(2000).emitWithAck("room.watch", roomId),
    ).toEqual({ ok: true });
    const received = vi.fn();
    viewer.on("availability.changed", received);
    const change = next(manager, "admin.changed");
    await http()
      .patch("/rooms/" + hidden.id)
      .set("Cookie", admin)
      .send({ capacity: 8 })
      .expect(200);
    expect(await change).toEqual({ kind: "room.changed", roomId: hidden.id });
    const visibleChange = next(viewer, "availability.changed");
    await http()
      .patch("/rooms/" + roomId)
      .set("Cookie", admin)
      .send({ capacity: 6 })
      .expect(200);
    await visibleChange;
    expect(received).toHaveBeenCalledTimes(1);
  });

  it("refuses inactive accounts and stops delivering after session revocation", async () => {
    const pending = client(
      (await sessionFixture(db, "STUDENT", "PENDING")).cookie,
    );
    const rejected = next(pending, "connect_error");
    pending.connect();
    await rejected;
    const a = client(admin);
    const ready = next(a, "campus.sync");
    a.connect();
    await ready;
    const notify = vi.fn();
    a.on("admin.changed", notify);
    await db.session.deleteMany({ where: { user: { role: "ADMIN" } } });
    const closed = next(a, "disconnect");
    await book(student).expect(201);
    await closed;
    expect(notify).not.toHaveBeenCalled();
  });

  it("matches known counts, time boundaries, utilization, filters and both export formats", async () => {
    const cancelled = await approved(student);
    await http()
      .patch(`/bookings/${cancelled.body.id}/cancel`)
      .set("Cookie", student)
      .expect(200);
    await approved(other);
    await approved((await sessionFixture(db)).cookie, to);
    await db.room.create({
      data: {
        name: "Unused",
        capacity: 4,
        location: "B",
        type: "study",
        equipment: ["wifi", "power"],
      },
    });
    const get = (path: string, query: object) =>
      http()
        .get("/analytics/campus" + path)
        .set("Cookie", admin)
        .query(query);
    const result = await get("", { ...range, type: "meeting" }).expect(200);
    expect(result.body).toMatchObject({
      bookings: 2,
      cancelled: 1,
      confirmed: 1,
      occupiedHours: 1,
      utilization: 0.5,
      daily: [{ date: "2026-11-17", bookings: 2 }],
    });
    expect(result.body.byRoom).toHaveLength(1);
    expect(
      (await get("/export.json", { ...range, roomId }).expect(200)).body,
    ).toEqual(result.body);
    expect(
      (await get("/export.csv", { ...range, roomId }).expect(200)).text,
    ).toContain("Lab,meeting,1,1,1,0.5");
    expect(
      (await get("", { ...range, type: "study" }).expect(200)).body.bookings,
    ).toBe(0);
    await get("", { from: to, to: from }).expect(400);
    await http().get("/analytics/campus").set("Cookie", student).expect(403);
    const own = await http()
      .get("/analytics/me")
      .set("Cookie", student)
      .query(range)
      .expect(200);
    expect(own.body).toMatchObject({
      bookings: 1,
      cancelled: 1,
      cancellationRate: 1,
      patterns: [{ type: "meeting", confirmed: 0, cancelled: 1 }],
    });
    expect(own.body.recent.map((r: { id: string }) => r.id)).toEqual([
      cancelled.body.id,
    ]);
    await http()
      .get("/analytics/me")
      .set("Cookie", student)
      .query({ userId: "other" })
      .expect(400);
  });

  it("validates private room uploads, serves previews and deletes bytes with metadata", async () => {
    const path = `/rooms/${roomId}/files`;
    const upload = (cookie: string, data: Buffer, name: string, type: string) =>
      http()
        .post(path)
        .set("Cookie", cookie)
        .attach("file", data, { filename: name, contentType: type });
    const image = sharp({
      create: { width: 2, height: 2, channels: 3, background: "white" },
    });
    const png = await image.png().toBuffer(),
      jpg = await image.jpeg().toBuffer();
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = Buffer.from(await pdf.save());
    await upload(student, png, "photo.png", "image/png").expect(403);
    await upload(
      admin,
      Buffer.from("invalid document"),
      "doc.pdf",
      "application/pdf",
    ).expect(400);
    await upload(admin, png, "photo.jpg", "image/jpeg").expect(400);
    await upload(
      admin,
      Buffer.alloc(10 * 1024 * 1024 + 1),
      "big.png",
      "image/png",
    ).expect(413);
    const file = await upload(admin, png, "photo.png", "image/png").expect(201);
    const cover = await upload(admin, jpg, "photo.jpg", "image/jpeg").expect(201);
    const details = await http().get(`/rooms/${roomId}`).set("Cookie", student).expect(200);
    expect(details.body.imageUrl).toBe(cover.body.url);
    expect(details.body.files).toBeUndefined();
    expect(details.body.content).toBeUndefined();
    const doc = await upload(
      admin,
      bytes,
      "guide.pdf",
      "application/pdf",
    ).expect(201);
    expect(
      (await http().get(path).set("Cookie", student).expect(200)).body,
    ).toHaveLength(3);
    await http()
      .get(doc.body.url)
      .set("Cookie", student)
      .expect("Content-Type", /pdf/)
      .expect(200);
    await http().get(file.body.url).expect(401);
    await http().delete(file.body.url).set("Cookie", student).expect(403);
    await db.room.update({ where: { id: roomId }, data: { active: false } });
    await http().get(file.body.url).set("Cookie", student).expect(404);
    await http().delete(file.body.url).set("Cookie", admin).expect(200);
    expect(
      await db.roomFile.findUnique({ where: { id: file.body.id } }),
    ).toBeNull();
  });
});
