ALTER TABLE "Booking"
  ALTER COLUMN "userId" DROP NOT NULL,
  ADD COLUMN "apiKeyId" TEXT,
  ADD COLUMN "startTime" TIMESTAMP(3),
  ADD COLUMN "endTime" TIMESTAMP(3);

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_apiKeyId_fkey"
  FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Booking_apiKeyId_startTime_idx"
  ON "Booking"("apiKeyId", "startTime");
