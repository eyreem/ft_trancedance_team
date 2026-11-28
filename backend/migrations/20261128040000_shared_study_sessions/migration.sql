BEGIN;

ALTER TABLE "Booking" DROP CONSTRAINT "Booking_policy_version_check";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_policy_version_check" CHECK ("policyVersion" IN (1, 2, 3));
ALTER TABLE "Booking" ALTER COLUMN "policyVersion" SET DEFAULT 3;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_study_session_check" CHECK (
  "policyVersion" <> 3 OR "roomType" <> 'study' OR
  EXTRACT(HOUR FROM "startsAt" AT TIME ZONE 'Africa/Casablanca') IN (8, 12, 16)
);

DROP INDEX "Booking_confirmed_room_start_key";
CREATE UNIQUE INDEX "Booking_confirmed_room_start_key"
ON "Booking" ("roomId", "startsAt") WHERE "status" = 'confirmed' AND "roomType" = 'meeting';

ALTER TABLE "Booking" DROP CONSTRAINT "Booking_confirmed_room_period_excl";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_confirmed_room_period_excl"
EXCLUDE USING gist ("roomId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&)
WHERE ("status" = 'confirmed' AND "roomType" = 'meeting');

ALTER TABLE "Booking" DROP CONSTRAINT "Booking_confirmed_student_period_excl";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_confirmed_student_period_excl"
EXCLUDE USING gist ("userId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&)
WHERE ("status" = 'confirmed' AND "userId" IS NOT NULL AND "policyVersion" IN (2, 3));

COMMIT;
