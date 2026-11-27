import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { io, type Socket } from "socket.io-client";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/prisma.service.js";
import { CampusChanges } from "../src/bookings/campus-changes.js";
import { configureApp } from "../src/app.setup.js";
import { sessionFixture } from "./fixtures.js";

function next(socket: Socket, event: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`Missing ${event}`)),
      3000,
    );
    socket.once(event, (data) => {
      clearTimeout(timeout);
      resolve(data);
    });
  });
}

describe("M3 private realtime delivery", () => {
  let app: INestApplication;
  let db: PrismaService;
  const sockets: Socket[] = [];
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    db = app.get(PrismaService);
  });
  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });
  afterAll(async () => {
    await app.close();
  });

  async function client(cookie: string) {
    const socket = io(await app.getUrl(), {
      autoConnect: false,
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
      extraHeaders: { Cookie: cookie },
    });
    sockets.push(socket);
    const ready = next(socket, "campus.sync");
    socket.connect();
    await ready;
    return socket;
  }

  it("delivers notification changes only to their owner, including multiple owner tabs", async () => {
    const owner = await sessionFixture(db);
    const other = await sessionFixture(db);
    const admin = await sessionFixture(db, "ADMIN");
    const [first, second, unrelated, manager] = await Promise.all([
      client(owner.cookie),
      client(owner.cookie),
      client(other.cookie),
      client(admin.cookie),
    ]);
    const wrongStudent = vi.fn(),
      wrongAdmin = vi.fn();
    unrelated.on("notifications.changed", wrongStudent);
    manager.on("notifications.changed", wrongAdmin);
    const received = Promise.all([
      next(first, "notifications.changed"),
      next(second, "notifications.changed"),
    ]);
    app
      .get(CampusChanges)
      .publish({ kind: "notifications.changed", userId: owner.id });
    await received;
    expect(wrongStudent).not.toHaveBeenCalled();
    expect(wrongAdmin).not.toHaveBeenCalled();
  });

  it("delivers personal booking invalidation without a room subscription", async () => {
    const owner = await sessionFixture(db);
    const other = await sessionFixture(db);
    const first = await client(owner.cookie),
      unrelated = await client(other.cookie);
    const wrong = vi.fn();
    unrelated.on("booking.changed", wrong);
    const received = next(first, "booking.changed");
    app
      .get(CampusChanges)
      .publish({
        kind: "booking.created",
        userId: owner.id,
        roomId: "room-id",
        bookingId: "booking-id",
      });
    expect(await received).toEqual({
      roomId: "room-id",
      bookingId: "booking-id",
    });
    expect(wrong).not.toHaveBeenCalled();
  });

  it("notifies and disconnects suspended users while preserving unrelated sockets", async () => {
    const admin = await sessionFixture(db, "ADMIN");
    const owner = await sessionFixture(db);
    const other = await sessionFixture(db);
    const first = await client(owner.cookie),
      unrelated = await client(other.cookie);
    const received = next(first, "account.changed");
    const disconnected = next(first, "disconnect");
    await request(app.getHttpServer())
      .patch(`/admin/users/${owner.id}/suspend`)
      .set("Cookie", admin.cookie)
      .expect(200);
    await Promise.all([received, disconnected]);
    expect(first.connected).toBe(false);
    expect(unrelated.connected).toBe(true);
    expect(await db.session.count({ where: { userId: owner.id } })).toBe(0);
  });
});
