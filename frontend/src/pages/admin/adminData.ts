import type { ApiRoom } from '../../api/student';

type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
type UserRole = 'student' | 'admin';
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

export type RoomInput = Omit<AdminRoom, 'id' | 'availableHours'> & {
  availableHours?: number[];
};
export type UserInput = Pick<AdminUser, 'name' | 'email' | 'role'> & { password?: string };
export type RoomFile = {
  id: string;
  roomId: string;
  name: string;
  type: string;
  size: number;
  url?: string;
};
export type ApiScope =
  | 'rooms:read'
  | 'rooms:write'
  | 'bookings:read'
  | 'bookings:write'
  | 'analytics:read'
  | 'users:read'
  | 'notifications:read';
export type ApiKey = {
  id: string;
  name: string;
  scopes: ApiScope[];
  userId?: string | null;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export type AdminNotification = {
  type?: string | null;
  targetType?: 'user' | 'booking' | 'room' | 'api-key' | null;
  targetId?: string | null;
  data?: {
    userName?: string;
    roomName?: string;
    fileName?: string;
    keyName?: string;
    reason?: string;
    count?: number;
    cancelledCount?: number;
    rejectedRequests?: number;
  };
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
};
