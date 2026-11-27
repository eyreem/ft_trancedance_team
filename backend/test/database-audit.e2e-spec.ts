import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { auditDatabase } from "../src/maintenance/database-audit.js";

const runFile = promisify(execFile);
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.TEST_DATABASE_URL,
    options: "-c timezone=UTC",
  }),
});
const hour = 3_600_000;
const nextHour = () => new Date(Math.ceil(Date.now() / hour) * hour + hour);
afterAll(() => prisma.$disconnect());

async function room(data = {}) {
  return prisma.room.create({
    data: {
      name: "Study A",
      type: "study",
      capacity: 6,
      location: "Floor 1",
      ...data,
    },
  });
}
async function owner() {
  return prisma.user.create({
    data: {
      email: `${randomUUID()}@example.test`,
      passwordHash: "unused-test-only",
    },
  });
}
async function booking(data = {}) {
  const r = await room();
  const u = await owner();
  const start = nextHour();
  return prisma.booking.create({
    data: {
      roomId: r.id,
      userId: u.id,
      startsAt: start,
      endsAt: new Date(start.getTime() + hour),
      ...data,
    },
  });
}
async function findings(code: string) {
  const report = await auditDatabase(prisma);
  return report.checks.find((check) => check.code === code)!;
}

// Test setup/cleanup is restricted to the disposable *_test database.
// The audit itself never writes and never boots auth, HTTP, or Socket.IO.
describe("M4 read-only database audit", () => {
  it("reports an empty database without false positives", async () => {
    const report = await auditDatabase(prisma);
    expect(report).toMatchObject({
      version: 1,
      ok: true,
      roomsScanned: 0,
      bookingsScanned: 0,
    });
    expect(report.checks).toHaveLength(5);
    expect(report.checks.every((check) => check.affectedCount === 0)).toBe(
      true,
    );
    expect(Number.isFinite(Date.parse(report.checkedAt))).toBe(true);
  });

  it("accepts valid bookings and retains disabled rooms as legitimate history", async () => {
    const b = await booking();
    await prisma.room.update({
      where: { id: b.roomId },
      data: { active: false },
    });
    await booking({ status: "cancelled", cancelledAt: new Date() });
    expect(await auditDatabase(prisma)).toMatchObject({
      ok: true,
      roomsScanned: 2,
      bookingsScanned: 2,
    });
  });

  it("detects invalid room fields and returns stable bounded samples with the full count", async () => {
    for (let index = 14; index >= 0; index--)
      await room({
        id: `bad-${String(index).padStart(2, "0")}`,
        name: " ",
        capacity: 1001,
      });
    const check = await findings("ROOM_DETAILS");
    expect(check.affectedCount).toBe(15);
    expect(check.sampleIds).toEqual(
      Array.from({ length: 10 }, (_, i) => `bad-${String(i).padStart(2, "0")}`),
    );
  });

  it("detects blank, repeated, long, and excessive equipment entries", async () => {
    for (const equipment of [
      [" "],
      ["wifi", "wifi"],
      ["x".repeat(51)],
      Array.from({ length: 21 }, (_, i) => `item-${i}`),
    ]) {
      await room({ equipment });
    }
    await room({ equipment: ["wifi", "whiteboard"] });
    expect((await findings("ROOM_EQUIPMENT")).affectedCount).toBe(4);
  });

  it("detects both forms of cancellation timestamp mismatch", async () => {
    const confirmed = await booking({ cancelledAt: new Date() });
    const cancelled = await booking({ status: "cancelled", cancelledAt: null });
    const check = await findings("BOOKING_CANCELLATION");
    expect(check.affectedCount).toBe(2);
    expect(check.sampleIds).toEqual(
      [confirmed.id, cancelled.id].sort((a, b) => a.localeCompare(b)),
    );
  });

  it("checks the creation window instead of treating historical bookings as invalid", async () => {
    const start = new Date("2025-01-05T10:00:00Z");
    await booking({
      startsAt: start,
      endsAt: new Date(start.getTime() + hour),
      createdAt: new Date("2025-01-04T10:00:00Z"),
    });
    await booking({
      startsAt: start,
      endsAt: new Date(start.getTime() + hour),
      createdAt: start,
    });
    await booking({
      startsAt: start,
      endsAt: new Date(start.getTime() + hour),
      createdAt: new Date("2024-12-21T10:00:00Z"),
    });
    expect((await findings("BOOKING_CREATION_WINDOW")).affectedCount).toBe(2);
  });

  it("accepts the exact fourteen-day boundary", async () => {
    const start = nextHour();
    await booking({
      startsAt: start,
      endsAt: new Date(start.getTime() + hour),
      createdAt: new Date(start.getTime() - 336 * hour),
    });
    expect((await findings("BOOKING_CREATION_WINDOW")).affectedCount).toBe(0);
  });

  it("counts only future confirmed bookings toward the per-owner limit", async () => {
    const u = await owner();
    await booking({ userId: u.id });
    await booking({ userId: u.id });
    await booking({
      userId: u.id,
      status: "cancelled",
      cancelledAt: new Date(),
    });
    const past = new Date("2025-01-02T10:00:00Z");
    await booking({
      userId: u.id,
      startsAt: past,
      endsAt: new Date(past.getTime() + hour),
      createdAt: new Date("2025-01-01T10:00:00Z"),
    });
    expect((await findings("UPCOMING_BOOKING_LIMIT")).affectedCount).toBe(0);
    await booking({ userId: u.id });
    expect(await findings("UPCOMING_BOOKING_LIMIT")).toMatchObject({
      affectedCount: 1,
      sampleIds: [u.id],
    });
  });

  it("leaves all inspected rows unchanged even when findings exist", async () => {
    await room({ name: " " });
    await booking({ status: "cancelled" });
    const before = {
      rooms: await prisma.room.findMany(),
      bookings: await prisma.booking.findMany(),
    };
    expect((await auditDatabase(prisma)).ok).toBe(false);
    expect(await prisma.room.findMany()).toEqual(before.rooms);
    expect(await prisma.booking.findMany()).toEqual(before.bookings);
  });

  it("runs with a database connection that enforces read-only transactions", async () => {
    await booking();
    const reader = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: process.env.TEST_DATABASE_URL,
        options: "-c timezone=UTC -c default_transaction_read_only=on",
      }),
    });
    try {
      await expect(
        reader.room.create({
          data: { name: "blocked", location: "X", type: "study", capacity: 1 },
        }),
      ).rejects.toThrow();
      expect((await auditDatabase(reader)).ok).toBe(true);
    } finally {
      await reader.$disconnect();
    }
  });

  it("outputs a parseable JSON report from the compiled command", async () => {
    await booking();
    const result = await runFile(
      process.execPath,
      ["scripts/audit-db.mjs", "--json"],
      {
        env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
        timeout: 10000,
      },
    );
    expect(JSON.parse(result.stdout)).toMatchObject({
      ok: true,
      roomsScanned: 1,
      bookingsScanned: 1,
    });
  });

  it("returns exit code 1 for findings without exposing room content", async () => {
    await room({ capacity: 1001, name: "PRIVATE-ROOM-NAME" });
    try {
      await runFile(process.execPath, ["scripts/audit-db.mjs", "--json"], {
        env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
        timeout: 10000,
      });
      throw new Error("Expected findings exit code");
    } catch (error) {
      const result = error as { code: number; stdout: string };
      expect(result.code).toBe(1);
      expect(JSON.parse(result.stdout).ok).toBe(false);
      expect(result.stdout).not.toContain("PRIVATE-ROOM-NAME");
    }
  });

  it("returns exit code 2 and helpful feedback when configuration is missing", async () => {
    await expect(
      runFile(process.execPath, ["scripts/audit-db.mjs"], {
        env: { ...process.env, DATABASE_URL: "" },
        timeout: 10000,
      }),
    ).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining("Set DATABASE_URL"),
    });
  });

  it("rejects unknown arguments and provides help without database access", async () => {
    const help = await runFile(
      process.execPath,
      ["scripts/audit-db.mjs", "--help"],
      { env: { ...process.env, DATABASE_URL: "" }, timeout: 10000 },
    );
    expect(help.stdout).toContain("Exit codes:");
    await expect(
      runFile(process.execPath, ["scripts/audit-db.mjs", "--fix"], {
        timeout: 10000,
      }),
    ).rejects.toMatchObject({
      code: 2,
      stderr: expect.stringContaining("Unknown option"),
    });
  });

  it("reports connection failure without printing credentials", async () => {
    try {
      await runFile(process.execPath, ["scripts/audit-db.mjs", "--json"], {
        env: {
          ...process.env,
          DATABASE_URL: "postgresql://audit:DO_NOT_LEAK@127.0.0.1:1/audit_test",
        },
        timeout: 10000,
      });
      throw new Error("Expected connection failure");
    } catch (error) {
      const result = error as { code: number; stderr: string; stdout: string };
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("Audit could not complete");
      expect(result.stderr).not.toContain("DO_NOT_LEAK");
      expect(result.stdout).toBe("");
    }
  });
});
