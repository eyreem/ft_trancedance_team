import { PublicApiController } from "./public-api.controller.js";

describe("PublicApiController", () => {
  it("exposes public room and booking operations through shared services", async () => {
    const roomsService = {
      listPublic: async () => ({ rooms: [] }),
      searchPublic: async () => ({ rooms: [] }),
      getPublic: async (id: string) => ({
        id,
        name: "Room",
        capacity: 1,
        available: true,
      }),
      create: async (dto: unknown) => ({ id: "new-room", dto }),
      update: async (id: string, dto: unknown) => ({ id, dto }),
    };
    const bookingsService = {
      listForApiKey: async (apiKeyId: string) => ({ bookings: [{ apiKeyId }] }),
      createForApiKey: async (apiKeyId: string, dto: unknown) => ({
        apiKeyId,
        dto,
      }),
      getForApiKey: async (id: string, apiKeyId: string) => ({ id, apiKeyId }),
    };
    const controller = new PublicApiController(
      roomsService as never,
      bookingsService as never,
    );
    const request = { apiKey: "key-a" };

    await expect(controller.listRooms()).resolves.toEqual({ rooms: [] });
    await expect(
      controller.searchRooms({
        page: 1,
        pageSize: 20,
        sort: "name",
        order: "asc",
      }),
    ).resolves.toEqual({ rooms: [] });
    await expect(controller.getRoom("room-a")).resolves.toMatchObject({
      id: "room-a",
    });
    await expect(
      controller.createRoom({ name: "Room" } as never, request),
    ).resolves.toMatchObject({ id: "new-room" });
    await expect(
      controller.updateRoom("room-a", { name: "Updated room" }, request),
    ).resolves.toMatchObject({ id: "room-a" });
    await expect(controller.deactivateRoom("room-a", request)).resolves.toMatchObject({
      id: "room-a",
    });
    await expect(
      controller.listBookings(request, { page: 1, pageSize: 20 }),
    ).resolves.toEqual({
      bookings: [{ apiKeyId: "key-a" }],
    });
    await expect(
      controller.createBooking(request, { roomId: "room-a" } as never),
    ).resolves.toMatchObject({
      apiKeyId: "key-a",
    });
    await expect(controller.getBooking(request, "booking-a")).resolves.toEqual({
      id: "booking-a",
      apiKeyId: "key-a",
    });
  });
});
