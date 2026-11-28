ALTER TABLE "User" ADD COLUMN "isPrimaryAdmin" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User" SET "isPrimaryAdmin" = true
WHERE id = (
  SELECT id FROM "User"
  WHERE role = 'ADMIN' AND status = 'APPROVED'
  ORDER BY "createdAt", id
  LIMIT 1
);

CREATE UNIQUE INDEX "User_one_primary_admin"
ON "User" ("isPrimaryAdmin") WHERE "isPrimaryAdmin";

ALTER TABLE "User" ADD CONSTRAINT "User_primary_admin_access"
CHECK (NOT "isPrimaryAdmin" OR (role = 'ADMIN' AND status = 'APPROVED'));
