import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { Clock } from "../src/bookings/clock.service.js";
import { sessionFixture } from "./fixtures.js";

const now = new Date("2026-11-16T09:00:00Z");

describe("Frontend API contracts", () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: Awaited<ReturnType<typeof sessionFixture>>;
  let first: typeof admin;
  let second: typeof admin;
  let roomId: string;
  const http = () => request(app.getHttpServer());
  const submit = () => http().post("/bookings").set("Cookie", first.cookie)
    .send({ roomId, startsAt: "2026-11-17T10:00:00Z" });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Clock).useValue({ now: () => now }).compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
  });
  beforeEach(async () => {
    admin = await sessionFixture(db, "ADMIN");
    first = await sessionFixture(db);
    second = await sessionFixture(db);
    roomId = (await db.room.create({ data: {
      name: "Contract room", type: "meeting", capacity: 4,
      location: "Campus", equipment: ["wifi", "power"],
    } })).id;
  });
  afterAll(() => app.close());

  it("opens a booking directly without exposing another student's record or password", async () => {
    const created = await submit().expect(201);
    const path = `/bookings/${created.body.id}`;
    const own = await http().get(path).set("Cookie", first.cookie).expect(200);
    expect(own.body.user).toEqual({ name: first.name, email: first.email });
    expect(own.body.room.id).toBe(roomId);
    expect(JSON.stringify(own.body)).not.toContain("passwordHash");
    await http().get(path).set("Cookie", admin.cookie).expect(200);
    await http().get(path).set("Cookie", second.cookie).expect(404);
    await http().get(path).expect(401);
  });

  it("paginates and filters report rows without mixing pending requests into report totals", async () => {
    for (const [index, status] of ["pending", "confirmed", "cancelled", "rejected"].entries()) {
      await db.booking.create({ data: {
        userId: index < 2 ? first.id : second.id, roomId, roomType: "meeting",
        status: status as "pending" | "confirmed" | "cancelled" | "rejected",
        startsAt: new Date(`2026-11-17T${10 + index}:00:00Z`),
        endsAt: new Date(`2026-11-17T${11 + index}:00:00Z`), createdAt: now,
        ...(status === "cancelled" ? { cancelledAt: now, cancellationReason: "student.cancelled" } : {}),
      } });
    }
    const result = await http().get("/bookings").set("Cookie", admin.cookie)
      .query({ statuses: "confirmed,cancelled", order: "desc", pageSize: 1 }).expect(200);
    expect(result.body.total).toBe(2);
    expect(result.body.items).toHaveLength(1);
    expect(result.body.items[0].status).toBe("cancelled");
    const next = await http().get("/bookings").set("Cookie", admin.cookie)
      .query({ statuses: "confirmed,cancelled", order: "desc", pageSize: 1, page: 2 }).expect(200);
    expect(next.body.items[0].status).toBe("confirmed");
    await http().get("/bookings").set("Cookie", admin.cookie)
      .query({ statuses: "confirmed,invalid" }).expect(400);
  });

  it("includes today's cancellation of tomorrow's booking in activity, not today's scheduled bookings", async () => {
    const created = await submit().expect(201);
    await http().patch(`/bookings/${created.body.id}/cancel`).set("Cookie", first.cookie).expect(200);
    const range = { from: "2026-11-16T00:00:00Z", to: "2026-11-17T00:00:00Z" };
    const scheduled = await http().get("/bookings").set("Cookie", first.cookie).query(range).expect(200);
    expect(scheduled.body.total).toBe(0);
    const activity = await http().get("/bookings").set("Cookie", first.cookie)
      .query({ ...range, period: "activity" }).expect(200);
    expect(activity.body.items.map((booking: { id: string }) => booking.id)).toEqual([created.body.id]);
  });

  it("marks only the current user's unread notifications in one idempotent operation", async () => {
    await db.notification.createMany({ data: [first.id, first.id, second.id].map((userId) => ({
      userId, title: "Review", message: "A test notification",
    })) });
    const result = await http().patch("/notifications/read-all").set("Cookie", first.cookie).expect(200);
    expect(result.body.count).toBe(2);
    expect(await db.notification.count({ where: { userId: second.id, isRead: false } })).toBe(1);
    expect(await db.notification.count()).toBe(3);
    const repeated = await http().patch("/notifications/read-all").set("Cookie", first.cookie).expect(200);
    expect(repeated.body.count).toBe(0);
    await http().patch("/notifications/read-all").expect(401);
  });
});
