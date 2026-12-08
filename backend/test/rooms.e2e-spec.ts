import type { INestApplication } from "@nestjs/common";
import { ExpressAdapter } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { createHash, randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/app.setup.js";
import { PrismaService } from "../src/prisma.service.js";

const runFile = promisify(execFile);

describe("M4 rooms and PostgreSQL (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let studentCookie: string;
  let adminCookie: string;
  let studentId: string;

  const activeRoom = {
    id: "de000000-0000-4000-8000-000000000001",
    name: "Study A",
    type: "study" as const,
    capacity: 6,
    location: "First floor",
    active: true,
    equipment: ["wifi", "power"],
  };
  const closedRoom = {
    ...activeRoom,
    id: "de000000-0000-4000-8000-000000000002",
    name: "Closed B",
    active: false,
  };
  const defaultRoomFields = {
    availableHours: Array.from({ length: 24 }, (_, hour) => hour),
    imageUrl: null,
  };

  // Create real, hashed sessions; password/login behavior has its own suite.
  async function createSession(role: "STUDENT" | "ADMIN") {
    const token = randomBytes(32).toString("base64url");
    const user = await prisma.user.create({
      data: {
        email: `${role.toLowerCase()}@example.test`,
        passwordHash: "unused-test-fixture",
        role,
        status: "APPROVED",
        sessions: {
          create: {
            tokenHash: createHash("sha256").update(token).digest("hex"),
            expiresAt: new Date(Date.now() + 60_000),
          },
        },
      },
    });
    return { id: user.id, cookie: `sid=${token}` };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication(new ExpressAdapter());
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    const student = await createSession("STUDENT");
    studentId = student.id;
    studentCookie = student.cookie;
    adminCookie = (await createSession("ADMIN")).cookie;
    await prisma.room.createMany({ data: [activeRoom, closedRoom] });
  });

  afterAll(async () => {
    await app?.close();
  });

  it("uses Express and reports a real database connection", async () => {
    expect(app.getHttpAdapter().getType()).toBe("express");
    const timezone = await prisma.$queryRaw<
      Array<{ TimeZone: string }>
    >`SHOW TIME ZONE`;
    expect(timezone[0].TimeZone).toBe("UTC");
    await request(app.getHttpServer()).get("/ready").expect(200, {
      status: "ready",
      database: "connected",
    });
  });

  it("returns 503 when the readiness query fails", async () => {
    const query = vi
      .spyOn(prisma, "$queryRaw")
      .mockRejectedValueOnce(new Error("Test outage"));
    try {
      await request(app.getHttpServer()).get("/ready").expect(503);
    } finally {
      query.mockRestore();
    }
  });

  it("requires a valid session for lists and details", async () => {
    await request(app.getHttpServer()).get("/rooms").expect(401);
    await request(app.getHttpServer())
      .get(`/rooms/${activeRoom.id}`)
      .expect(401);
  });

  it("lists only active rooms for a student", async () => {
    await request(app.getHttpServer())
      .get("/rooms")
      .set("Cookie", studentCookie)
      .expect(200, [{ ...activeRoom, ...defaultRoomFields }]);
  });

  it("lists active and closed rooms for an admin, sorted by name", async () => {
    await request(app.getHttpServer())
      .get("/rooms")
      .set("Cookie", adminCookie)
      .expect(200, [
        { ...closedRoom, ...defaultRoomFields },
        { ...activeRoom, ...defaultRoomFields },
      ]);
  });

  it("returns the room details with the documented fields", async () => {
    await request(app.getHttpServer())
      .get(`/rooms/${activeRoom.id}`)
      .set("Cookie", studentCookie)
      .expect(200, { ...activeRoom, ...defaultRoomFields });
    await request(app.getHttpServer())
      .get(`/rooms/${closedRoom.id}`)
      .set("Cookie", adminCookie)
      .expect(200, { ...closedRoom, ...defaultRoomFields });
  });

  it("does not reveal a closed room to a student", async () => {
    await request(app.getHttpServer())
      .get(`/rooms/${closedRoom.id}`)
      .set("Cookie", studentCookie)
      .expect(404, {
        statusCode: 404,
        code: "NOT_FOUND",
        message: "Room not found",
        details: [],
      });
  });

  it("returns the same not-found response for a missing room", async () => {
    await request(app.getHttpServer())
      .get("/rooms/missing-room")
      .set("Cookie", adminCookie)
      .expect(404, {
        statusCode: 404,
        code: "NOT_FOUND",
        message: "Room not found",
        details: [],
      });
  });

  it("checks current approval status on every request", async () => {
    await prisma.user.update({
      where: { id: studentId },
      data: { status: "SUSPENDED" },
    });
    await request(app.getHttpServer())
      .get("/rooms")
      .set("Cookie", studentCookie)
      .expect(403);
  });

  it("enforces positive capacity in PostgreSQL", async () => {
    await expect(
      prisma.room.create({
        data: {
          ...activeRoom,
          id: "invalid-capacity",
          capacity: 0,
        },
      }),
    ).rejects.toThrow();
    expect(await prisma.room.count()).toBe(2);
  });

  it("creates three visible initial rooms without duplicates", async () => {
    await prisma.room.deleteMany();
    const options = { env: { ...process.env, NODE_ENV: "test" } };
    await runFile(process.execPath, ["scripts/seed-rooms.mjs"], options);
    await runFile(process.execPath, ["scripts/seed-rooms.mjs"], options);
    expect(await prisma.room.count()).toBe(3);
    expect(await prisma.room.count({ where: { active: true } })).toBe(3);
  });

  it("publishes room response schemas in OpenAPI", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/docs-json")
      .expect(200);
    expect(
      response.body.paths["/rooms"].get.responses["200"].content[
        "application/json"
      ].schema,
    ).toMatchObject({
      type: "array",
      items: { $ref: "#/components/schemas/RoomResponseDto" },
    });
    expect(
      response.body.components.schemas.RoomResponseDto.properties.capacity
        .minimum,
    ).toBe(1);
  });
});
