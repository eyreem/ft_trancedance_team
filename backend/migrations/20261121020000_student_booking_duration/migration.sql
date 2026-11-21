ALTER TABLE "Booking"
  DROP CONSTRAINT IF EXISTS "Booking_one_hour_check",
  DROP CONSTRAINT IF EXISTS "Booking_hourly_start_check",
  ADD CONSTRAINT "Booking_student_hour_check"
  CHECK ("userId" IS NULL OR (
    "endsAt" - "startsAt" = INTERVAL '1 hour'
    AND date_trunc('hour', "startsAt" AT TIME ZONE 'UTC') = "startsAt" AT TIME ZONE 'UTC'
  ));
