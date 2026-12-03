-- Room equipment is optional: an active room no longer needs wifi and power.
ALTER TABLE "Room" DROP CONSTRAINT IF EXISTS "Room_active_equipment_check";
