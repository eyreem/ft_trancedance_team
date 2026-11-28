import { CampusChanges } from "../src/bookings/campus-changes.js";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { parse } from "csv-parse/sync";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";
import { sessionFixture } from "./fixtures.js";

const roomData = {
  name: "Room A",
  type: "study" as const,
  capacity: 6,
  location: "First floor",
  equipment: ["wifi", "power", "whiteboard"],
};

describe("M4 room management and data transfers", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Awaited<ReturnType<typeof sessionFixture>>;
  let student: typeof admin;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => {
    admin = await sessionFixture(prisma, "ADMIN");
    student = await sessionFixture(prisma);
  });
  afterAll(async () => {
    await app?.close();
  });

  it("creates, edits, disables and enables a room without deleting it", async () => {
    const result = await request(app.getHttpServer())
      .post("/rooms")
      .set("Cookie", admin.cookie)
      .send({ ...roomData, name: "  Room A  " })
      .expect(201);
    expect(result.body).toMatchObject({ ...roomData, active: true });
    const id = result.body.id;
    await request(app.getHttpServer())
      .patch(`/rooms/${id}`)
      .set("Cookie", admin.cookie)
      .send({ capacity: 10 })
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/rooms/${id}`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(
      (await prisma.room.findUniqueOrThrow({ where: { id } })).active,
    ).toBe(false);
    await request(app.getHttpServer())
      .patch(`/rooms/${id}`)
      .set("Cookie", admin.cookie)
      .send({ active: true })
      .expect(200);
    expect(await prisma.room.count()).toBe(1);
  });

  it("publishes room changes only for successful writes", async () => {
    const receive = vi.fn();
    const subscription = app.get(CampusChanges).changes.subscribe(receive);
    const http = app.getHttpServer();
    try {
      const room = await request(http)
        .post("/rooms")
        .set("Cookie", admin.cookie)
        .send(roomData)
        .expect(201);
      const roomId: string = room.body.id;
      await request(http)
        .patch(`/rooms/${roomId}`)
        .set("Cookie", admin.cookie)
        .send({ capacity: 8 })
        .expect(200);
      await request(http)
        .post("/rooms/import")
        .set("Cookie", admin.cookie)
        .send([{ ...roomData, id: roomId }, {}])
        .expect(400);
      await request(http)
        .post("/rooms/import")
        .set("Cookie", admin.cookie)
        .send([{ ...roomData, id: roomId }])
        .expect(201);
      expect(
        receive.mock.calls.filter(([event]) => event.kind === "room.changed"),
      ).toEqual(Array(3).fill([{ kind: "room.changed", roomId }]));
    } finally {
      subscription.unsubscribe();
    }
  });

  it("blocks student administration and transfers", async () => {
    const http = app.getHttpServer();
    await request(http)
      .post("/rooms")
      .set("Cookie", student.cookie)
      .send(roomData)
      .expect(403);
    await request(http)
      .patch("/rooms/unknown")
      .set("Cookie", student.cookie)
      .send({ active: false })
      .expect(403);
    await request(http)
      .delete("/rooms/unknown")
      .set("Cookie", student.cookie)
      .expect(403);
    await request(http)
      .get("/rooms/export")
      .set("Cookie", student.cookie)
      .expect(403);
    await request(http)
      .post("/rooms/import")
      .set("Cookie", student.cookie)
      .send([roomData])
      .expect(403);
  });

  it.each([
    { capacity: 0 },
    { capacity: 2.5 },
    { name: "" },
    { name: "   " },
    { active: "false" },
    { location: null },
    { equipment: ["wifi", "wifi"] },
    { type: "other" },
  ])("rejects invalid room data %j", async (invalid) => {
    await request(app.getHttpServer())
      .post("/rooms")
      .set("Cookie", admin.cookie)
      .send({ ...roomData, ...invalid })
      .expect(400);
    expect(await prisma.room.count()).toBe(0);
  });

  it("rejects null update values and handles missing rooms", async () => {
    const room = await prisma.room.create({ data: roomData });
    await request(app.getHttpServer())
      .patch(`/rooms/${room.id}`)
      .set("Cookie", admin.cookie)
      .send({ name: null })
      .expect(400);
    await request(app.getHttpServer())
      .patch("/rooms/missing")
      .set("Cookie", admin.cookie)
      .send({ name: "new" })
      .expect(404);
    await request(app.getHttpServer())
      .delete("/rooms/missing")
      .set("Cookie", admin.cookie)
      .expect(404);
  });

  it("combines filters and paginates stably when sort values tie", async () => {
    const ids = [
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000002",
    ];
    await prisma.room.createMany({
      data: [
        ...ids.map((id) => ({ ...roomData, id })),
        { ...roomData, type: "meeting", name: "Other", capacity: 3 },
        { ...roomData, name: "Closed", active: false },
      ],
    });
    const path =
      "/rooms/search?q=room&type=study&minCapacity=5&location=first&equipment=wifi,whiteboard&sort=capacity&order=desc&pageSize=1";
    const first = await request(app.getHttpServer())
      .get(path)
      .set("Cookie", student.cookie)
      .expect(200);
    const second = await request(app.getHttpServer())
      .get(path + "&page=2")
      .set("Cookie", student.cookie)
      .expect(200);
    expect(first.body.total).toBe(2);
    expect(first.body.items[0].id).toBe(ids[0]);
    expect(second.body.items[0].id).toBe(ids[1]);
    const closed = await request(app.getHttpServer())
      .get("/rooms/search?active=false")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(closed.body.total).toBe(1);
    await request(app.getHttpServer())
      .get("/rooms/search?active=false")
      .set("Cookie", student.cookie)
      .expect(403);
  });

  it.each([
    "page=0",
    "pageSize=101",
    "sort=passwordHash",
    "order=unsafe",
    "minCapacity=no",
    "active=no",
    "extra=value",
  ])("rejects invalid search query %s", async (query) => {
    await request(app.getHttpServer())
      .get("/rooms/search?" + query)
      .set("Cookie", admin.cookie)
      .expect(400);
  });

  it("imports atomically and returns the invalid row and field", async () => {
    const response = await request(app.getHttpServer())
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .send({ rooms: [roomData, { ...roomData, capacity: -1 }] })
      .expect(400);
    expect(
      response.body.details.some(
        (d: { field: string }) => d.field === "rows[2].capacity",
      ),
    ).toBe(true);
    expect(await prisma.room.count()).toBe(0);
    await request(app.getHttpServer())
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .send({ rooms: [roomData] })
      .expect(201);
    expect(await prisma.room.count()).toBe(1);
  });

  it("rejects duplicate IDs, unknown fields and invalid payloads", async () => {
    const row = { ...roomData, id: "00000000-0000-4000-8000-000000000001" };
    for (const data of [
      [row, row],
      [{ ...roomData, surprise: true }],
      [],
      { wrong: [] },
      [null],
    ]) {
      await request(app.getHttpServer())
        .post("/rooms/import")
        .set("Cookie", admin.cookie)
        .send(data)
        .expect(400);
    }
    expect(await prisma.room.count()).toBe(0);
  });

  it("round trips CSV quotes, commas, Unicode, booleans and equipment", async () => {
    const room = await prisma.room.create({
      data: { ...roomData, name: 'Salle "A", الدراسة', active: false },
    });
    const exported = await request(app.getHttpServer())
      .get("/rooms/export?format=csv")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(exported.headers["content-disposition"]).toContain("rooms.csv");
    const rows = parse<Record<string, string>>(exported.text, {
      columns: true,
      bom: true,
    });
    expect(rows[0].active).toBe("false");
    expect(rows[0].name).toBe(room.name);
    await request(app.getHttpServer())
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .attach("file", Buffer.from(exported.text), "rooms.csv")
      .expect(201);
    expect(await prisma.room.count()).toBe(1);
    expect(await prisma.room.findUnique({ where: { id: room.id } })).toEqual(
      room,
    );
  });

  it("round trips JSON and updates by ID rather than duplicating rooms", async () => {
    const room = await prisma.room.create({ data: roomData });
    const exported = await request(app.getHttpServer())
      .get("/rooms/export?format=json")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(exported.body).toEqual([room]);
    exported.body[0].capacity = 8;
    await request(app.getHttpServer())
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .attach("file", Buffer.from(JSON.stringify(exported.body)), "rooms.json")
      .expect(201);
    expect(await prisma.room.count()).toBe(1);
    expect(
      (await prisma.room.findUniqueOrThrow({ where: { id: room.id } }))
        .capacity,
    ).toBe(8);
  });

  it("rejects malformed files, duplicate headers and files larger than 1 MiB", async () => {
    for (const [name, data] of [
      ["rooms.json", "{broken"],
      ["rooms.csv", "name,name\nA,B"],
      ["rooms.txt", "hello"],
    ]) {
      await request(app.getHttpServer())
        .post("/rooms/import")
        .set("Cookie", admin.cookie)
        .attach("file", Buffer.from(data), name)
        .expect(400);
    }
    await request(app.getHttpServer())
      .post("/rooms/import")
      .set("Cookie", admin.cookie)
      .attach("file", Buffer.alloc(1024 * 1024 + 1, "x"), "rooms.csv")
      .expect(413);
    expect(await prisma.room.count()).toBe(0);
  });

  it("escapes spreadsheet formulas in exported CSV", async () => {
    await prisma.room.create({ data: { ...roomData, name: "=1+1" } });
    const exported = await request(app.getHttpServer())
      .get("/rooms/export?format=csv")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(
      parse<Record<string, string>>(exported.text, {
        columns: true,
        bom: true,
      })[0].name,
    ).toBe("'=1+1");
  });
  it("handles simultaneous imports of the same new ID without an internal error", async () => {
    const row = { ...roomData, id: "de000000-0000-4000-8000-000000000099" };
    const results = await Promise.all(
      [1, 2].map(() =>
        request(app.getHttpServer())
          .post("/rooms/import")
          .set("Cookie", admin.cookie)
          .send({ rooms: [row] }),
      ),
    );
    expect(results.some((result) => result.status === 201)).toBe(true);
    expect(
      results.every((result) => result.status === 201 || result.status === 409),
    ).toBe(true);
    expect(await prisma.room.count()).toBe(1);
  });
});
