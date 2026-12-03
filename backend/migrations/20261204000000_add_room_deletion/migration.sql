-- A deleted room leaves the site for good; its row stays so past bookings keep their room.
ALTER TABLE "Room" ADD COLUMN "deletedAt" TIMESTAMPTZ(3);
