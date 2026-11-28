export type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type UserRole = 'student' | 'admin';
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isPrimaryAdmin?: boolean;
  createdAt: string;
};

export type RoomType = 'study' | 'meeting';
export type AdminRoom = {
  id: string;
  name: string;
  location: string;
  capacity: number;
  type: RoomType;
  active: boolean;
  equipment: string[];
  imageUrl?: string | null;
};

export type OverviewData = {
  date: string;
  todayBookings: number;
  activeRooms: number;
  inactiveRooms: number;
  approvedStudents: number;
  pendingApplications: number;
  dailyBookings: { date: string; value: number }[];
  sessions: {
    id: string;
    room: string;
    student: string;
    startsAt: string;
    endsAt: string;
  }[];
};

export type RoomInput = Omit<AdminRoom, 'id'>;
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

export type Reservation = {
  id: string;
  userId: string;
  student: string;
  roomId: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'rejected' | 'completed';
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
  };
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
};
