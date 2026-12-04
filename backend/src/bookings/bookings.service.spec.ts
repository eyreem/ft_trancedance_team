import { BookingsService } from "./bookings.service.js";

describe("BookingsService", () => {
  it("rejects overlapping bookings before creating one", async () => {
    const student = { id: "student", role: "STUDENT", status: "APPROVED" };
    const key = {
      id: "key-id",
      userId: student.id,
      user: student,
      scopes: ["bookings:write"],
      revokedAt: null,
      expiresAt: null,
    };
    const tx = {
      user: { findUnique: async () => student },
      apiKey: { findUnique: async () => key },
      $queryRaw: vi.fn(),
      room: {
        findUnique: async () => ({
          id: "room-id",
          name: "Room",
          capacity: 10,
          active: true,
          availableHours: Array.from({ length: 24 }, (_, hour) => hour),
          type: "meeting", equipment: ["wifi", "power"],
        }),
      },
      booking: {
        count: async () => 0,
        findMany: async () => [],
        findFirst: async () => ({ id: "existing-booking" }),
        create: async () => {
          throw new Error("create should not be called");
        },
      },
    };
    const prisma = {
      apiKey: { findUnique: async () => key },
      $transaction: (run: (client: typeof tx) => unknown) => run(tx),
    } as never;
    const service = new BookingsService(
      prisma,
      {} as never,
      { now: () => new Date("2026-11-24T09:00:00.000Z") } as never,
      { publish: vi.fn() } as never,
      {} as never,
    );

    await expect(
      service.createForApiKey("key-id", {
        roomId: "room-id",
        startTime: "2026-11-24T10:00:00.000Z",
        endTime: "2026-11-24T11:00:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "STUDENT_BOOKING_OVERLAP" });
  });

  it("only returns bookings owned by the requesting API key", async () => {
    const prisma = {
      booking: {
        findFirst: async (args: { where: { id: string; apiKeyId: string } }) =>
          args.where.apiKeyId === "owner-key"
            ? {
                id: "booking-id",
                roomId: "room-id",
                startTime: new Date("2027-01-01T10:00:00Z"),
                endTime: new Date("2027-01-01T11:00:00Z"),
                startsAt: new Date("2027-01-01T10:00:00Z"),
                endsAt: new Date("2027-01-01T11:00:00Z"),
                createdAt: new Date("2026-12-01T10:00:00Z"),
              }
            : null,
      },
    } as never;
    const service = new BookingsService(
      prisma,
      {} as never,
      { now: () => new Date() } as never,
      { publish: vi.fn() } as never,
      {} as never,
    );

    await expect(
      service.getForApiKey("booking-id", "other-key"),
    ).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      service.getForApiKey("booking-id", "owner-key"),
    ).resolves.toMatchObject({
      id: "booking-id",
    });
  });
  it("rechecks the student role before cancelling through a bound API key", async () => {
    const user = { id: "student", role: "ADMIN", status: "APPROVED" };
    const tx = {
      $queryRaw: vi.fn(),
      user: { findUnique: async () => user },
      booking: { findUnique: async () => ({ id: "booking", userId: user.id }) },
    };
    const prisma = {
      apiKey: {
        findUnique: async () => ({ user, revokedAt: null, expiresAt: null }),
      },
      $transaction: (run: (client: typeof tx) => unknown) => run(tx),
    };
    const service = new BookingsService(
      prisma as never,
      {} as never,
      { now: () => new Date() } as never,
      {} as never,
      {} as never,
    );
    await expect(
      service.cancelForApiKey("booking", "key"),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
