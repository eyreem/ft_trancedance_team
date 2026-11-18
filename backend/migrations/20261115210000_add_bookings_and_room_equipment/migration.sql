ALTER TABLE "Room" ADD COLUMN "equipment" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TYPE "BookingStatus" AS ENUM ('confirmed', 'cancelled');

CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'confirmed',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ(3),
    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Booking_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_time_order_check" CHECK ("endsAt" > "startsAt")
);

-- Cancelled rows remain as history but no longer occupy the room's slot.
CREATE UNIQUE INDEX "Booking_confirmed_room_start_key"
ON "Booking" ("roomId", "startsAt") WHERE "status" = 'confirmed';
CREATE INDEX "Booking_roomId_startsAt_idx" ON "Booking" ("roomId", "startsAt");
CREATE INDEX "Booking_userId_status_startsAt_idx" ON "Booking" ("userId", "status", "startsAt");
