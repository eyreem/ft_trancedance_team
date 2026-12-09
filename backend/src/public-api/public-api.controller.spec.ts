import { PublicApiController } from "./public-api.controller.js";

describe("PublicApiController", () => {
  it("uses the shared room service for all five public operations", async () => {
    const rooms = {
      listPublic: vi.fn().mockResolvedValue({ rooms: [] }),
      getPublic: vi.fn().mockResolvedValue({ id: "room-a" }),
      create: vi.fn().mockResolvedValue({ id: "new-room" }),
      update: vi.fn().mockResolvedValue({ id: "room-a" }),
    };
    const controller = new PublicApiController(rooms as never);
    const request = { apiKey: "key-a" };
    const values = {
      name: "Meeting room", type: "meeting", capacity: 6, location: "Floor 1",
      equipment: ["wifi"], active: true, availableHours: [8, 9],
    } as const;

    await expect(controller.listRooms()).resolves.toEqual({ rooms: [] });
    await expect(controller.getRoom("room-a")).resolves.toEqual({ id: "room-a" });
    await expect(controller.createRoom(values as never)).resolves.toEqual({ id: "new-room" });
    await controller.replaceRoom("room-a", values as never, request);
    expect(rooms.update).toHaveBeenLastCalledWith("room-a", values, "api-key:key-a");
    await controller.deactivateRoom("room-a", request);
    expect(rooms.update).toHaveBeenLastCalledWith("room-a", { active: false }, "api-key:key-a");
  });
});
