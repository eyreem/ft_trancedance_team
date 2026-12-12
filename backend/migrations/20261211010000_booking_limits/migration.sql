CREATE TABLE "BookingLimits" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "daily" INTEGER NOT NULL DEFAULT 1,
    "weekly" INTEGER NOT NULL DEFAULT 3,

    CONSTRAINT "BookingLimits_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BookingLimits_single_row" CHECK ("id" = 1),
    CONSTRAINT "BookingLimits_values" CHECK ("daily" >= 1 AND "weekly" >= "daily")
);

INSERT INTO "BookingLimits" ("id") VALUES (1);
