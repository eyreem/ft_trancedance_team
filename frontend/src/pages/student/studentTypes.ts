import type { ApiNotification } from '../../api/student';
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

type LocalizedText = Record<StudentLanguage, string>;

export type StudentRoom = {
  id: string;
  name: LocalizedText;
  location: LocalizedText;
  capacity: number;
  type: RoomType;
  active: boolean;
  equipment: string[];
  image?: string;
  pdfUrl?: string | null;
  pdfName?: string | null;
};

export type BookingAvailabilityReason =
  | 'occupied'
  | 'bookingDayBlocked'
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

// Presentation data mapped from the shared booking API.
export type WeeklyAvailability = {
  // Exact instants at the two campus Mondays; format them in the campus timezone.
  weekStartsAt: string;
  weekEndsAt: string;
  campusToday: string;
  date: string;
  quota: BookingQuota;
  slots: BookingInterval[];
};

export type BookingInterval = {
  startsAt: string;
  endsAt: string;
  localStart: string;
  localEnd: string;
  eligible: boolean;
  reason?: BookingAvailabilityReason;
  remainingPlaces?: number;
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
};

type StudentReservationStatus = 'confirmed' | 'completed' | 'cancelled';

export type StudentReservation = {
  id: string;
  room: StudentRoom;
  startsAt: string;
  endsAt: string;
  status: StudentReservationStatus;
  cancellationReason?: string | null;
};

export type StudentNotification = ApiNotification;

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
