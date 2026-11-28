BEGIN;
ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS "Booking_student_hour_check";
ALTER TABLE "Booking" ADD COLUMN "roomType" "RoomType";
UPDATE "Booking" b SET "roomType" = r.type FROM "Room" r WHERE r.id = b."roomId";
ALTER TABLE "Booking" ALTER COLUMN "roomType" SET NOT NULL;
ALTER TABLE "Booking" ADD COLUMN "policyVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Booking" ALTER COLUMN "policyVersion" SET DEFAULT 2;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_policy_version_check" CHECK ("policyVersion" IN (1, 2));
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_policy_duration_check" CHECK (
  "policyVersion" = 1 OR (
    date_trunc('hour', "startsAt" AT TIME ZONE 'UTC') = "startsAt" AT TIME ZONE 'UTC'
    AND "endsAt" - "startsAt" = CASE WHEN "roomType" = 'study' THEN INTERVAL '4 hours' ELSE INTERVAL '1 hour' END
    AND "endsAt" <= (("startsAt" AT TIME ZONE 'Africa/Casablanca')::date + 1)::timestamp AT TIME ZONE 'Africa/Casablanca'
  )
);
ALTER TABLE "Booking" DROP CONSTRAINT "Booking_apiKeyId_fkey";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_apiKeyId_fkey"
  FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Booking_userId_roomType_startsAt_idx" ON "Booking"("userId", "roomType", "startsAt");
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_confirmed_student_period_excl"
  EXCLUDE USING gist ("userId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&)
  WHERE ("status" = 'confirmed' AND "userId" IS NOT NULL AND "policyVersion" = 2);
UPDATE "Room" SET "equipment" = COALESCE((
 SELECT array_agg(DISTINCT CASE
   WHEN lower(replace(replace(btrim(item), '-', ''), ' ', '')) = 'wifi' THEN 'wifi'
   WHEN lower(replace(replace(btrim(item), '-', ''), ' ', '')) IN ('power', 'powersockets', 'sockets') THEN 'power'
   ELSE btrim(item) END)
 FROM unnest("equipment") item
), ARRAY[]::TEXT[]);
ALTER TABLE "Room" ADD CONSTRAINT "Room_active_equipment_check"
  CHECK (NOT "active" OR "equipment" @> ARRAY['wifi','power']::TEXT[]) NOT VALID;
COMMIT;
