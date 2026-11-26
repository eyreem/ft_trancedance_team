import type { StudentLanguage } from '../../i18n/student';

export type StudentSection = 'rooms' | 'bookings' | 'notifications' | 'activity';
export type RoomType = 'study' | 'meeting';
export type RoomEquipment =
  | 'wifi'
  | 'whiteboard'
  | 'display'
  | 'quiet'
  | 'power'
  | 'conferenceScreen';

export type LocalizedText = Record<StudentLanguage, string>;

export type StudentRoomFile = {
  id: string;
  name: LocalizedText;
  url?: string;
};

export type StudentRoom = {
  id: string;
  name: LocalizedText;
  location: LocalizedText;
  capacity: number;
  type: RoomType;
  active: boolean;
  equipment: string[];
  availableSlotsToday?: number;
  image?: string;
  description?: LocalizedText;
  files?: StudentRoomFile[];
};

export type RoomAvailabilityDay = {
  bookedHours: number[];
  noAvailability?: boolean;
};

export type RoomAvailabilityByDate = Record<string, RoomAvailabilityDay>;

export type ReservationSelection = {
  room: StudentRoom;
  date: string;
  startHour: number;
  startsAt: string;
  endsAt: string;
  timezone: 'Africa/Casablanca';
};

export type StudentReservationStatus = 'confirmed' | 'completed' | 'cancelled';

export type StudentReservation = {
  id: string;
  reference: string;
  room: StudentRoom;
  startsAt: string;
  endsAt: string;
  timezone: 'Africa/Casablanca';
  status: StudentReservationStatus;
  sourceKey?: string;
};

export type StudentNotificationKind =
  | 'generic'
  | 'bookingConfirmed'
  | 'roomUpdated'
  | 'bookingCancelled'
  | 'accountApproved';

export type StudentNotificationDestination =
  | { type: 'room'; roomId: string }
  | { type: 'bookings' }
  | { type: 'rooms' };

export type StudentNotification = {
  id: string;
  kind: StudentNotificationKind;
  title?: string;
  message?: string;
  createdAt: string;
  read: boolean;
  room?: StudentRoom;
  reference?: string;
  startsAt?: string;
  endsAt?: string;
  destination?: StudentNotificationDestination;
};

export type StudentActivityEvent = {
  id: string;
  kind: 'booked' | 'completed' | 'cancelled';
  occurredAt: string;
  room: StudentRoom;
};

export type StudentActivityData = {
  completedSessions: number;
  reservedHours: number;
  pastBookings: number;
  cancelledPastBookings: number;
  sessionsOverTime: { label: LocalizedText; value: number }[];
  preferredRoomTypes: { type: RoomType; count: number }[];
  recentActivity: StudentActivityEvent[];
};

export type StudentPageProps = {
  language?: StudentLanguage;
  onLanguageChange?: (language: StudentLanguage) => void;
  onNavigate?: (page: StudentSection | 'admin') => void;
  preview?: boolean;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  unreadNotifications?: number;
};
