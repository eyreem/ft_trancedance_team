import type { UserRole } from "@prisma/client";

export const roomAndBookingManagers: UserRole[] = ["ADMIN", "MODERATOR"];

export function notificationRoles(type: string): UserRole[] {
  if (type.startsWith("room") || type.startsWith("booking."))
    return roomAndBookingManagers;
  return ["ADMIN"];
}
