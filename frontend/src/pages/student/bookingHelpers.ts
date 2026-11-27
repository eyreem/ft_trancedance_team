import { locales } from '../../i18n/languages';
import type { StudentLanguage } from '../../i18n/student';
import type {
  ReservationSelection,
  RoomAvailabilityByDate,
  StudentReservation,
} from './studentTypes';
import { campusDate, campusTimezone } from './studentAvailability';
import { previewRoomAvailability } from './studentData';

export const maxUpcomingReservations = 2;

export function selectionKey(selection: ReservationSelection) {
  return `${selection.room.id}:${selection.startsAt}:${selection.endsAt}`;
}

export function createPreviewReservation(
  selection: ReservationSelection,
  sequence: number,
): StudentReservation {
  return {
    id: `preview-booking-${sequence}-${selectionKey(selection)}`,
    reference: `BK-DEMO-${String(sequence).padStart(4, '0')}`,
    room: selection.room,
    startsAt: selection.startsAt,
    endsAt: selection.endsAt,
    timezone: selection.timezone,
    status: 'confirmed',
    sourceKey: selectionKey(selection),
  };
}

export function addConfirmedReservationOnce(
  reservations: StudentReservation[],
  reservation: StudentReservation,
) {
  return reservations.some(
    (item) => item.sourceKey === reservation.sourceKey && item.status === 'confirmed',
  )
    ? reservations
    : [...reservations, reservation];
}

export function cancelReservationInList(
  reservations: StudentReservation[],
  reservationId: string,
) {
  return reservations.map((reservation) =>
    reservation.id === reservationId
      ? { ...reservation, status: 'cancelled' as const }
      : reservation,
  );
}

function bookingTime(value: string) {
  return Date.parse(/(Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + 'Z');
}

export function reservationGroups(reservations: StudentReservation[], clock: string) {
  const now = bookingTime(clock);
  return {
    upcoming: reservations.filter((item) => item.status === 'confirmed' && bookingTime(item.startsAt) > now),
    past: reservations.filter((item) =>
      item.status === 'completed' || (item.status === 'confirmed' && bookingTime(item.endsAt) <= now))
      .map((item) => ({ ...item, status: 'completed' as const })),
    current: reservations.filter((item) => item.status === 'confirmed'
      && bookingTime(item.startsAt) <= now && bookingTime(item.endsAt) > now),
    cancelled: reservations.filter((item) => item.status === 'cancelled'),
  };
}

export function canCancelReservation(reservation: StudentReservation, clock: string) {
  return reservation.status === 'confirmed' && bookingTime(reservation.startsAt) > bookingTime(clock);
}

export function availabilityWithReservations(
  roomId: string,
  reservations: StudentReservation[],
): RoomAvailabilityByDate {
  const base = previewRoomAvailability[roomId] ?? {};
  const result = Object.fromEntries(
    Object.entries(base).map(([date, value]) => [
      date,
      { ...value, bookedHours: [...value.bookedHours] },
    ]),
  ) as RoomAvailabilityByDate;

  for (const reservation of reservations) {
    if (reservation.room.id !== roomId || reservation.status !== 'confirmed') continue;
    const date = reservation.startsAt.slice(0, 10);
    const hour = Number(reservation.startsAt.slice(11, 13));
    const day = result[date] ?? { bookedHours: [] };
    if (!day.bookedHours.includes(hour)) day.bookedHours.push(hour);
    result[date] = day;
  }
  return result;
}

export function formatBookingDate(value: string, language: StudentLanguage, long = true) {
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: 'Africa/Casablanca',
    weekday: long ? 'long' : undefined,
    day: 'numeric',
    month: long ? 'long' : 'short',
    year: long ? 'numeric' : undefined,
  }).format(new Date(displayInstant(value)));
}

function displayInstant(value: string) {
  return /(Z|[+-]\d{2}:\d{2})$/i.test(value) ? Date.parse(value) : Date.parse(value.slice(0, 10) + 'T12:00:00Z');
}

export function bookingHour(value: string) {
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value)) return value.slice(11, 16);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: campusTimezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value));
}

export function endsNextDay(reservation: Pick<StudentReservation, 'startsAt' | 'endsAt'>) {
  return campusDate(displayInstant(reservation.startsAt)) !== campusDate(displayInstant(reservation.endsAt));
}
