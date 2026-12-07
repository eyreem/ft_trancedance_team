import type { ApiRoom, ApiNotification } from '../../api/student';

type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
type UserRole = 'student' | 'admin' | 'moderator';
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isPrimaryAdmin?: boolean;
  createdAt: string;
};

export type AdminRoom = ApiRoom;

export type RoomInput = Pick<AdminRoom, 'name' | 'location' | 'capacity' | 'type' | 'active' | 'equipment'> & {
  availableHours?: number[];
};
export type UserInput = Pick<AdminUser, 'name' | 'email' | 'role'> & { password?: string };
export type ApiScope =
  | 'rooms:read'
  | 'rooms:write'
  | 'bookings:read'
  | 'bookings:write';
export type ApiKey = {
  id: string;
  name: string;
  scopes: ApiScope[];
  userId?: string | null;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export type AdminNotification = ApiNotification;
