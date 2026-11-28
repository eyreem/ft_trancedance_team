ALTER TABLE "Booking" ALTER COLUMN "status" SET DEFAULT 'pending';
ALTER TABLE "Booking" ADD COLUMN "reviewedAt" TIMESTAMPTZ(3);
ALTER TABLE "Booking" ADD COLUMN "reviewedBy" TEXT;
ALTER TABLE "Booking" ADD COLUMN "reviewReason" TEXT;

CREATE INDEX "Booking_pending_review_idx"
ON "Booking" ("startsAt") WHERE status = 'pending';
