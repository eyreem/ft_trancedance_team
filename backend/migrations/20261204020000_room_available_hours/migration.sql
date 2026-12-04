ALTER TABLE "Room" ADD COLUMN "availableHours" INTEGER[] NOT NULL
  DEFAULT ARRAY[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23];

UPDATE "Room" SET "availableHours" = ARRAY(
  SELECT generate_series("openingHour", "closingHour" - 1)
);

ALTER TABLE "Room"
  DROP COLUMN "openingHour",
  DROP COLUMN "closingHour",
  ADD CONSTRAINT "Room_available_hours_check" CHECK (
    "availableHours" <@ ARRAY[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23]
    AND array_position("availableHours", NULL) IS NULL
  );
