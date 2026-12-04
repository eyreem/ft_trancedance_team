ALTER TABLE "Room"
  ADD COLUMN "openingHour" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "closingHour" INTEGER NOT NULL DEFAULT 24,
  ADD CONSTRAINT "Room_opening_hours_check" CHECK (
    "openingHour" >= 0 AND "closingHour" <= 24 AND "openingHour" < "closingHour"
  );
