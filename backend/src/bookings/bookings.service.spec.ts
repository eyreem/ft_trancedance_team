import { BookingsService } from "./bookings.service.js";

describe("BookingsService", () => {
  it("rejects overlapping bookings before creating one", async () => {
    const student = { id: "student", role: "STUDENT", status: "APPROVED" };
    const tx = {
      user: { findUnique: async () => student },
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
      service.create({
        roomId: "room-id",
        startsAt: "2026-11-24T10:00:00.000Z",
      }, student as never),
    ).rejects.toMatchObject({ status: 409, code: "STUDENT_BOOKING_OVERLAP" });
  });

  it("only lets students read their own bookings", async () => {
    const prisma = {
      booking: {
        findFirst: vi.fn().mockImplementation(async ({ where }) =>
          where.userId === "owner" ? { id: "booking", room: { id: "room" } } : null),
      },
    };
    const service = new BookingsService(
      prisma as never, { withMedia: (room: unknown) => room } as never,
      {} as never, {} as never, {} as never,
    );
    await expect(service.get("booking", { id: "other", role: "STUDENT" } as never))
      .rejects.toMatchObject({ status: 404 });
    await expect(service.get("booking", { id: "owner", role: "STUDENT" } as never))
      .resolves.toMatchObject({ id: "booking" });
  });

  it("rechecks account status before cancelling a booking", async () => {
    const tx = {
      $queryRaw: vi.fn(),
      user: { findUnique: async () => ({ id: "student", role: "STUDENT", status: "SUSPENDED" }) },
      booking: { findUnique: async () => ({ id: "booking", userId: "student" }) },
    };
    const prisma = { $transaction: (run: (client: typeof tx) => unknown) => run(tx) };
    const service = new BookingsService(prisma as never, {} as never, {} as never, {} as never, {} as never);
    await expect(service.cancel("booking", { id: "student" } as never))
      .rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
