import { BookingsService } from "./bookings.service.js";

describe("BookingsService", () => {
  it("rejects overlapping bookings before creating one", async () => {
    const tx = {
      $queryRaw: vi.fn(),
      room: {
        findUnique: async () => ({
          id: "room-id",
          name: "Room",
          capacity: 10,
          active: true,
        }),
      },
      booking: {
        count: async () => 0,
        findFirst: async () => ({ id: "existing-booking" }),
        create: async () => {
          throw new Error("create should not be called");
        },
      },
    };
    const prisma = { $transaction: (run: (client: typeof tx) => unknown) => run(tx) } as never;
    const service = new BookingsService(
      prisma,
      {} as never,
      { now: () => new Date("2026-11-24T09:00:00.000Z") } as never,
      { publish: vi.fn() } as never,
    );

    await expect(
      service.createForApiKey("key-id", {
        roomId: "room-id",
        startTime: "2026-11-24T10:00:00.000Z",
        endTime: "2026-11-24T11:00:00.000Z",
      }),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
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
});
