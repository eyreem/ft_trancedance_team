CREATE TYPE "RoomType" AS ENUM ('study', 'meeting');

CREATE TABLE "Room" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "RoomType" NOT NULL,
    "capacity" INTEGER NOT NULL CHECK ("capacity" > 0),
    "location" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);
