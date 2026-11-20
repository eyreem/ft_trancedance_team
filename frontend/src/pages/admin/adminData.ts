import { overviewText } from '../../i18n/admin/overview';
import type { Language } from '../../i18n/languages';

export type UserStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type UserRole = 'student' | 'admin';
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
};

export type RoomType = 'study' | 'meeting';
export type AdminRoom = {
  image?: string;
  id: string;
  name: string;
  location: string;
  capacity: number;
  type: RoomType;
  active: boolean;
  equipment: string[];
  description: string;
};

export type OverviewData = {
  date: string;
  todayBookings: number;
  activeRooms: number;
  maintenanceRooms: number;
  approvedStudents: number;
  approvedThisWeek: number;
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
export type UserInput = Pick<AdminUser, 'name' | 'email' | 'role' | 'status'>;
export type RoomFile = {
  id: string;
  roomId: string;
  name: string;
  type: string;
  size: number;
  url?: string;
};
export type DisableRoomDecision = {
  active: boolean;
  cancelExisting: boolean;
  reason: string;
};
export type ApiScope = 'rooms:read' | 'rooms:write' | 'bookings:read' | 'bookings:write';
export type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiScope[];
  expiresAt: string;
  lastUsedAt?: string;
  revoked: boolean;
};
export type ApiKeyInput = Pick<ApiKey, 'name' | 'scopes' | 'expiresAt'>;
export type CreatedApiKey = { record: ApiKey; secret: string };

export const previewFiles: RoomFile[] = [
  { id: 'f1', roomId: 'r1', name: 'room-guide.pdf', type: 'application/pdf', size: 246000 },
];
export const previewKeys: ApiKey[] = [
  {
    id: 'k1',
    name: 'Campus display',
    prefix: 'preview_display',
    scopes: ['rooms:read'],
    expiresAt: '2027-01-01',
    revoked: false,
  },
  {
    id: 'k2',
    name: 'Booking integration',
    prefix: 'preview_booking',
    scopes: ['rooms:read', 'bookings:read'],
    expiresAt: '2027-01-01',
    revoked: true,
  },
];

export type Reservation = {
  id: string;
  userId: string;
  student: string;
  roomId: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  status: 'confirmed' | 'cancelled' | 'completed';
};
export type AdminNotification = {
  id: string;
  type: 'accountRequest' | 'roomUpdated' | 'roomDisabled' | 'bookingCancelled';
  entity: string;
  createdAt: string;
  read: boolean;
};

function sampleTime(daysAgo: number, time: string) {
  const date = new Date(`2026-10-31T${time}:00Z`);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString();
}

export const previewUsers: AdminUser[] = [
  {
    id: 'u1',
    name: 'Salma A.',
    email: 'salma@example.test',
    role: 'student',
    status: 'pending',
    createdAt: '2026-10-27T07:18:00Z',
  },
  {
    id: 'u2',
    name: 'Adam R.',
    email: 'adam@example.test',
    role: 'student',
    status: 'approved',
    createdAt: '2026-10-26T09:00:00Z',
  },
  {
    id: 'u3',
    name: 'Meryem L.',
    email: 'meryem@example.test',
    role: 'student',
    status: 'approved',
    createdAt: '2026-10-25T09:00:00Z',
  },
  {
    id: 'u4',
    name: 'Ilyas K.',
    email: 'ilyas@example.test',
    role: 'student',
    status: 'suspended',
    createdAt: '2026-10-24T10:00:00Z',
  },
  {
    id: 'u5',
    name: 'Sara B.',
    email: 'sara@example.test',
    role: 'student',
    status: 'rejected',
    createdAt: '2026-10-24T12:00:00Z',
  },
  {
    id: 'u6',
    name: 'Yassine M.',
    email: 'yassine@example.test',
    role: 'student',
    status: 'pending',
    createdAt: '2026-10-28T10:00:00Z',
  },
  {
    id: 'u7',
    name: 'Aya T.',
    email: 'aya@example.test',
    role: 'admin',
    status: 'approved',
    createdAt: '2026-10-23T10:00:00Z',
  },
];

export const previewRooms: AdminRoom[] = [
  {
    id: 'r1',
    name: 'Study Room A',
    location: 'Building A · Floor 1',
    capacity: 4,
    type: 'study',
    active: true,
    equipment: ['Wi-Fi', 'Whiteboard'],
    description: '',
  },
  {
    id: 'r2',
    name: 'Meeting Room B',
    location: 'Building B · Floor 1',
    capacity: 8,
    type: 'meeting',
    active: true,
    equipment: ['Screen', 'Wi-Fi'],
    description: '',
  },
  {
    id: 'r3',
    name: 'Study Room C',
    location: 'Library · Ground floor',
    capacity: 6,
    type: 'study',
    active: true,
    equipment: ['Wi-Fi'],
    description: '',
  },
  {
    id: 'r4',
    name: 'Meeting Room D',
    location: 'Building B · Floor 2',
    capacity: 10,
    type: 'meeting',
    active: false,
    equipment: ['Screen'],
    description: '',
  },
];
export const previewReservations: Reservation[] = [
  {
    id: 'BK-1026',
    userId: 'u3',
    student: 'Meryem L.',
    roomId: 'r1',
    startsAt: sampleTime(0, '22:00'),
    endsAt: sampleTime(0, '23:00'),
    createdAt: sampleTime(2, '11:00'),
    status: 'confirmed',
  },
  {
    id: 'BK-1027',
    userId: 'u2',
    student: 'Adam R.',
    roomId: 'r2',
    startsAt: sampleTime(0, '13:00'),
    endsAt: sampleTime(0, '14:00'),
    createdAt: sampleTime(1, '08:00'),
    status: 'confirmed',
  },
  {
    id: 'BK-1028',
    userId: 'u2',
    student: 'Adam R.',
    roomId: 'r1',
    startsAt: sampleTime(4, '09:00'),
    endsAt: sampleTime(4, '10:00'),
    createdAt: sampleTime(5, '11:00'),
    status: 'completed',
  },
  {
    id: 'BK-1029',
    userId: 'u3',
    student: 'Meryem L.',
    roomId: 'r3',
    startsAt: sampleTime(3, '17:00'),
    endsAt: sampleTime(3, '18:00'),
    createdAt: sampleTime(4, '14:00'),
    status: 'completed',
  },
  {
    id: 'BK-1030',
    userId: 'u2',
    student: 'Adam R.',
    roomId: 'r3',
    startsAt: sampleTime(2, '10:00'),
    endsAt: sampleTime(2, '11:00'),
    createdAt: sampleTime(3, '15:00'),
    status: 'cancelled',
  },
];

export const previewNotifications: AdminNotification[] = [
  {
    id: 'n1',
    type: 'accountRequest',
    entity: 'Salma A.',
    createdAt: sampleTime(0, '08:18'),
    read: false,
  },
  {
    id: 'n2',
    type: 'roomUpdated',
    entity: 'Meeting Room B',
    createdAt: sampleTime(0, '07:00'),
    read: false,
  },
  {
    id: 'n3',
    type: 'roomDisabled',
    entity: 'Meeting Room D',
    createdAt: sampleTime(1, '16:00'),
    read: true,
  },
  {
    id: 'n4',
    type: 'bookingCancelled',
    entity: 'BK-1030',
    createdAt: sampleTime(2, '10:00'),
    read: true,
  },
];

export function getOverviewPreviewData(language: Language): OverviewData {
  const text = overviewText[language];
  return {
    date: '2026-10-31T12:00:00Z',
    todayBookings: 24,
    activeRooms: 6,
    maintenanceRooms: 1,
    approvedStudents: 128,
    approvedThisWeek: 12,
    pendingApplications: 3,
    dailyBookings: [12, 18, 22, 16, 19, 13, 10].map((value, index) => ({
      date: new Date(Date.UTC(2026, 9, 26 + index, 12)).toISOString(),
      value,
    })),
    sessions: [
      {
        id: 'preview-1',
        room: text.meetingRoom,
        student: 'Adam R.',
        startsAt: '2026-10-31T13:00:00Z',
        endsAt: '2026-10-31T14:00:00Z',
      },
      {
        id: 'preview-2',
        room: text.studyRoomC,
        student: 'Salma A.',
        startsAt: '2026-10-31T17:00:00Z',
        endsAt: '2026-10-31T18:00:00Z',
      },
      {
        id: 'preview-3',
        room: text.studyRoomA,
        student: 'Meryem L.',
        startsAt: '2026-10-31T22:00:00Z',
        endsAt: '2026-11-01T00:00:00Z',
      },
    ],
  };
}
