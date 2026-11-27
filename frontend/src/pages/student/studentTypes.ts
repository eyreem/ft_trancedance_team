import type { StudentLanguage } from '../../i18n/student';

export type StudentSection = 'rooms' | 'bookings' | 'notifications' | 'activity';
export type StudentPage =
  | { area: 'student'; section: StudentSection; roomId?: string }
  | { area: 'booking'; page: 'review' }
  | { area: 'booking'; page: 'success'; bookingId?: string };

export type RoomType = 'study' | 'meeting';
export type RoomEquipment =
  | 'wifi'
  | 'whiteboard'
  | 'display'
  | 'quiet'
  | 'power'
  | 'conferenceScreen'
  | 'projector'
  | 'tables'
  | 'chairs';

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
  image?: string;
  description?: LocalizedText;
  files?: StudentRoomFile[];
};

export type BookingAvailabilityReason =
  | 'occupied'
  | 'overlappingBooking'
  | 'dailyLimit'
  | 'weeklyLimit'
  | 'pastTime'
  | 'roomUnavailable';

export type BookingQuota = Record<RoomType, {
  weeklyUsed: number;
  weeklyLimit: number;
  dailyRemaining: number;
}>;

// Presentation data. API field names and validation are pending agreement.
export type WeeklyAvailability = {
  // Campus local ISO timestamps with explicit UTC offsets at the two Mondays.
  weekStartsAt: string;
  weekEndsAt: string;
  campusToday: string;
  date: string;
  quota: BookingQuota;
  slots: BookingInterval[];
  cancellationGuidance?: 'beforeStart';
};

export type BookingInterval = {
  startsAt: string;
  endsAt: string;
  localStart: string;
  localEnd: string;
  eligible: boolean;
  reason?: BookingAvailabilityReason;
};

export type ReservationSelection = {
  room: StudentRoom;
  date: string;
  startsAt: string;
  endsAt: string;
  localStart: string;
  localEnd: string;
  weekEndsAt: string;
  quota: BookingQuota;
  cancellationGuidance?: WeeklyAvailability['cancellationGuidance'];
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
  quotaAfterBooking?: BookingQuota;
};

export type StudentNotificationKind =
  | 'generic'
  | 'bookingConfirmed'
  | 'bookingCancelledByStudent'
  | 'bookingCancelledByAdmin'
  | 'bookingCancelledByRoomClosure'
  | 'accountApproved'
  | 'accountAccessChanged';

export type StudentNotificationDestination =
  | { type: 'room'; roomId: string }
  | { type: 'booking'; bookingId: string }
  | { type: 'bookings' }
  | { type: 'rooms' };

export type StudentNotification = {
  id: string;
  kind: StudentNotificationKind;
  title?: string;
  message?: string;
  createdAt: string;
  read: boolean;
  room?: Pick<StudentRoom, 'name'>;
  reason?: string;
  startsAt?: string;
  endsAt?: string;
  localStart?: string;
  localEnd?: string;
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
  from: string;
  to: string;
  bookings: number;
  cancelled: number;
  cancellationRate: number;
  sessionsOverTime: { label: LocalizedText; value: number }[];
  preferredRoomTypes: { type: RoomType; count: number }[];
  recentActivity: StudentActivityEvent[];
};

export type StudentPageProps = {
  language?: StudentLanguage;
  onLanguageChange?: (language: StudentLanguage) => void;
  onNavigate?: (page: StudentSection) => void;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  unreadNotifications?: number;
};
