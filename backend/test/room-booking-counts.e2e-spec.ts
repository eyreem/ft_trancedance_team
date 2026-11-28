import { PrismaService } from "../src/prisma.service.js";
import { roomBookingCounts } from "../src/bookings/room-booking-counts.js";
import { sessionFixture } from "./fixtures.js";

const db = new PrismaService();
afterAll(() => db.$disconnect());

it("counts each booking once and retains rooms with no matching bookings", async () => {
  const { id: userId } = await sessionFixture(db);
  const data = {
    name: "Library",
    type: "study" as const,
    capacity: 8,
    location: "North",
    equipment: ["wifi", "power"],
  };
  const room = await db.room.create({ data });
  const empty = await db.room.create({ data: { ...data, active: false } });
  const from = new Date("2026-11-19T10:00:00Z");
  const to = new Date("2026-11-19T11:00:00Z");
  const slot = {
    roomType: "study" as const,
    policyVersion: 1,
    status: "confirmed" as const,
    roomId: room.id,
    userId,
    startsAt: from,
    endsAt: to,
  };
  await db.booking.createMany({
    data: [
      slot,
      { ...slot, status: "cancelled", cancelledAt: from },
      { ...slot, startsAt: to, endsAt: new Date("2026-11-19T12:00:00Z") },
    ],
  });
  const counts = await roomBookingCounts(db, from, to);
  expect(counts).toHaveLength(2);
  expect(counts).toContainEqual({
    roomId: room.id,
    confirmed: 1n,
    cancelled: 1n,
  });
  expect(counts).toContainEqual({
    roomId: empty.id,
    confirmed: 0n,
    cancelled: 0n,
  });
  await expect(roomBookingCounts(db, to, from)).rejects.toThrow(RangeError);
});
