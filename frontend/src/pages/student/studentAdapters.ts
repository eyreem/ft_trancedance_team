import { fileUrl, type ApiNotification, type ApiRoom, type Booking, type BookingWithRoom, type PersonalAnalytics, type RoomFile } from '../../api/student';
import { locales } from '../../i18n/languages';
import { addDays, campusDate, campusTimezone } from './studentAvailability';
import type { StudentActivityData, StudentActivityEvent, StudentNotification, StudentReservation, StudentRoom } from './studentTypes';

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
  return ['wifi', 'whiteboard', 'display', 'quiet', 'power', 'projector'].includes(key) ? key : value;
}

export function toStudentRoom(room: ApiRoom, files?: RoomFile[]): StudentRoom {
  return {
    ...room,
    name: sameText(room.name),
    location: sameText(room.location),
    equipment: Array.from(new Set(room.equipment.map(equipmentKey))),
    files: files?.map((file) => ({ id: file.id, name: sameText(file.name), url: fileUrl(file) })),
  };
}

export function toStudentReservation(booking: Booking, room: StudentRoom): StudentReservation {
  return { ...booking, room, reference: booking.id, timezone: campusTimezone };
}

export function toStudentNotification(item: ApiNotification): StudentNotification {
  return { id: item.id, createdAt: item.createdAt, read: item.isRead, kind: 'generic', title: item.title, message: item.message };
}

export function toStudentActivity(
  report: PersonalAnalytics, bookings: BookingWithRoom[], clock: string,
): StudentActivityData {
  const now = Date.parse(clock);
  const ended = bookings.filter((booking) => Date.parse(booking.endsAt) <= now && booking.startsAt < report.to);
  const completed = ended.filter((booking) => booking.status === 'confirmed');
  const today = campusDate(now);
  const sessionsOverTime = Array.from({ length: 4 }, (_, index) => {
    const start = addDays(today, -27 + index * 7);
    const end = addDays(start, 7);
    const label = (locale: string) => new Intl.DateTimeFormat(locale, {
      timeZone: campusTimezone, month: 'short', day: 'numeric',
    }).format(new Date(start + 'T12:00:00Z'));
    return {
      label: { en: label(locales.en), fr: label(locales.fr), ar: label(locales.ar) },
      value: completed.filter((booking) => {
        const day = campusDate(booking.endsAt);
        return day >= start && day < end;
      }).length,
    };
  });

  const recentActivity = bookings.flatMap((booking) => {
    const room = toStudentRoom(booking.room);
    const events: StudentActivityEvent[] = [
      { id: booking.id + ':created', kind: 'booked', occurredAt: booking.createdAt, room },
    ];
    if (booking.status === 'cancelled' && booking.cancelledAt) {
      events.push({ id: booking.id + ':cancelled', kind: 'cancelled', occurredAt: booking.cancelledAt, room });
    } else if (booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now) {
      events.push({ id: booking.id + ':completed', kind: 'completed', occurredAt: booking.endsAt, room });
    }
    return events;
  }).filter((event) => event.occurredAt >= report.from)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt)).slice(0, 10);

  return {
    completedSessions: report.patterns.reduce((sum, pattern) => sum + pattern.completed, 0),
    reservedHours: report.patterns.reduce((sum, pattern) => sum + pattern.reservedHours, 0),
    pastBookings: ended.length,
    cancelledPastBookings: ended.filter((booking) => booking.status === 'cancelled').length,
    sessionsOverTime,
    preferredRoomTypes: report.patterns.flatMap(({ type, confirmed }) =>
      type === 'study' || type === 'meeting' ? [{ type, count: confirmed }] : []),
    recentActivity,
  };
}
