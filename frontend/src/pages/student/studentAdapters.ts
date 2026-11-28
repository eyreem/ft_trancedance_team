import { fileUrl, type Availability, type ApiNotification, type ApiRoom, type Booking, type BookingWithRoom, type PersonalAnalytics, type RoomFile } from '../../api/student';
import { locales } from '../../i18n/languages';
import { campusDate, campusTimezone } from './studentAvailability';
import { apiUrl } from '../../api/http';
import studyImage from '../../assets/rooms/study-room.jpg';
import meetingImage from '../../assets/rooms/meeting-room.jpg';
import type { StudentActivityData, StudentActivityEvent, StudentNotification, StudentReservation, StudentRoom, WeeklyAvailability, BookingAvailabilityReason } from './studentTypes';

export function sameText(value: string) {
  return { en: value, fr: value, ar: value };
}

const equipmentAliases: Record<string, string> = {
  'wi-fi': 'wifi',
  'power sockets': 'power',
  screen: 'display',
  'conference screen': 'conferenceScreen',
  conferencescreen: 'conferenceScreen',
};

export function equipmentKey(value: string) {
  const key = value.trim().toLowerCase();
  if (Object.hasOwn(equipmentAliases, key)) return equipmentAliases[key];
  return ['wifi', 'whiteboard', 'display', 'quiet', 'power', 'projector', 'tables', 'chairs'].includes(key) ? key : value;
}

export function toStudentRoom(room: ApiRoom, files?: RoomFile[]): StudentRoom {
  return {
    ...room,
    name: sameText(room.name),
    location: sameText(room.location),
    equipment: Array.from(new Set(room.equipment.map(equipmentKey))),
    image: room.imageUrl ? apiUrl(room.imageUrl) : room.type === 'study' ? studyImage : meetingImage,
    files: files?.map((file) => ({ id: file.id, name: sameText(file.name), url: fileUrl(file) })),
  };
}

export function toStudentReservation(booking: Booking, room: StudentRoom): StudentReservation {
  return { ...booking, room, reference: booking.id, timezone: campusTimezone };
}

export function toStudentNotification(item: ApiNotification): StudentNotification {
  const notification: StudentNotification = {
    id: item.id, createdAt: item.createdAt, read: item.isRead,
    kind: 'generic', title: item.title, message: item.message,
  };
  if (item.type === 'booking.created' || item.type === 'booking.confirmed') notification.kind = 'bookingConfirmed';
  if (item.type === 'booking.requested') notification.kind = 'bookingRequested';
  if (item.type === 'booking.rejected') notification.kind = item.data?.reason === 'request.expired'
    ? 'bookingExpired' : item.data?.reason === 'slot.approved' ? 'bookingUnavailable' : 'bookingRejected';
  if (item.type === 'booking.cancelled') {
    notification.kind = item.data?.reason === 'room.disabled' ? 'bookingCancelledByRoomClosure'
      : item.data?.reason === 'student.cancelled_late' ? 'bookingCancelledLate'
      : item.data?.reason === 'student.cancelled' ? 'bookingCancelledByStudent' : 'bookingCancelledByAdmin';
  }
  if (item.type === 'account.approved' || item.type === 'user.approved') notification.kind = 'accountApproved';
  if (item.type?.startsWith('account.') || item.type?.startsWith('user.')) {
    if (notification.kind !== 'accountApproved') notification.kind = 'accountAccessChanged';
  }
  if (item.data?.roomName) notification.room = { name: sameText(item.data.roomName) };
  notification.startsAt = item.data?.startsAt;
  notification.endsAt = item.data?.endsAt;
  if (item.targetType === 'booking' && item.targetId) notification.destination = { type: 'booking', bookingId: item.targetId };
  if (item.targetType === 'room' && item.targetId) notification.destination = { type: 'room', roomId: item.targetId };
  return notification;
}

export function toStudentActivity(
  report: PersonalAnalytics, bookings: BookingWithRoom[], clock: string,
): StudentActivityData {
  const now = Date.parse(clock);
  const from = Date.parse(report.from);
  const to = Date.parse(report.to);
  const completed = bookings.filter((booking) => booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now);
  const sessionsOverTime = Array.from({ length: 4 }, (_, index) => {
    const length = (to - from) / 4;
    const start = from + index * length;
    const end = start + length;
    const label = (locale: string) => new Intl.DateTimeFormat(locale, {
      timeZone: campusTimezone, month: 'short', day: 'numeric',
    }).format(start);
    return {
      label: { en: label(locales.en), fr: label(locales.fr), ar: label(locales.ar) },
      value: completed.filter((booking) => {
        const instant = Date.parse(booking.startsAt);
        return instant >= start && instant < end;
      }).length,
    };
  });

  const recentActivity = bookings.flatMap((booking) => {
    const room = toStudentRoom(booking.room);
    const events: StudentActivityEvent[] = [
      { id: booking.id + ':created', kind: booking.status === 'pending' || booking.status === 'rejected' || booking.reviewedAt ? 'requested' : 'booked', occurredAt: booking.createdAt, room },
    ];
    if (booking.reviewedAt) {
      events.push({ id: booking.id + ':reviewed', kind: booking.status === 'rejected' ? 'rejected' : 'booked', occurredAt: booking.reviewedAt, room });
    }
    if (booking.status === 'cancelled' && booking.cancelledAt) {
      events.push({ id: booking.id + ':cancelled', kind: 'cancelled', occurredAt: booking.cancelledAt, room });
    } else if (booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now) {
      events.push({ id: booking.id + ':completed', kind: 'completed', occurredAt: booking.endsAt, room });
    }
    return events;
  }).filter((event) => Date.parse(event.occurredAt) >= from && Date.parse(event.occurredAt) < to)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt)).slice(0, 10);

  return {
    completedSessions: report.patterns.reduce((sum, pattern) => sum + pattern.completed, 0),
    reservedHours: report.patterns.reduce((sum, pattern) => sum + pattern.reservedHours, 0),
    from: report.from,
    to: report.to,
    bookings: report.bookings,
    cancelled: report.cancelled,
    cancellationRate: report.cancellationRate,
    sessionsOverTime,
    preferredRoomTypes: report.patterns.flatMap(({ type, confirmed }) =>
      type === 'study' || type === 'meeting' ? [{ type, count: confirmed }] : []),
    recentActivity,
  };
}


export function toWeeklyAvailability(value: Availability, clock: string): WeeklyAvailability | undefined {
  const usage = value.usage;
  if (!usage) return;
  const day = usage.days.find((item) => item.date === value.date);
  const quota = (type: 'meeting' | 'study') => ({
    weeklyUsed: usage.used[type],
    weeklyLimit: usage.weeklyLimitPerType,
    dailyRemaining: day?.blocked ? 0 : Math.max(0, usage.dailyLimitPerType - (day?.[type] ?? 0)),
  });
  const reasons: Record<string, BookingAvailabilityReason> = {
    SLOT_UNAVAILABLE: 'occupied',
    BOOKING_DAY_BLOCKED: 'bookingDayBlocked',
    STUDENT_BOOKING_OVERLAP: 'overlappingBooking',
    DAILY_BOOKING_LIMIT: 'dailyLimit',
    WEEKLY_BOOKING_LIMIT: 'weeklyLimit',
    ROOM_INACTIVE: 'roomUnavailable',
    ROOM_SETUP_INCOMPLETE: 'roomUnavailable',
  };
  return {
    weekStartsAt: value.week.startsAt,
    weekEndsAt: value.week.endsAt,
    campusToday: campusDate(clock),
    date: value.date,
    quota: { meeting: quota('meeting'), study: quota('study') },
    cancellationGuidance: 'beforeStart',
    slots: value.slots.map((slot) => ({ ...slot, eligible: slot.bookable,
      reason: slot.reason ? reasons[slot.reason] ?? 'roomUnavailable' : undefined })),
  };
}
