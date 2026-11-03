import type { OverviewLanguage } from '../i18n/overview';

export type AdminLanguage = OverviewLanguage;
export type AdminSection = 'overview' | 'applications' | 'users' | 'rooms';

export type PageProps = {
  language?: AdminLanguage;
  onLanguageChange?: (language: AdminLanguage) => void;
  onNavigate?: (page: AdminSection) => void;
  pendingApplications?: number;
  loading?: boolean;
  error?: string;
  preview?: boolean;
  onRetry?: () => void;
};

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
  sessions: { id: string; room: string; student: string; startsAt: string; endsAt: string }[];
};
