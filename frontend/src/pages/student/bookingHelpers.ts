import { overviewLocales } from '../../i18n/overview';
import type { StudentLanguage } from '../../i18n/student';
import type {
  ReservationSelection,
  RoomAvailabilityByDate,
  StudentReservation,
} from './studentTypes';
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

export function reservationGroups(reservations: StudentReservation[], clock: string) {
  return {
    upcoming: reservations.filter(
      (reservation) => reservation.status === 'confirmed' && reservation.startsAt > clock,
    ),
    past: reservations.filter(
      (reservation) =>
        reservation.status === 'completed' ||
        (reservation.status === 'confirmed' && reservation.startsAt <= clock),
    ),
    cancelled: reservations.filter((reservation) => reservation.status === 'cancelled'),
  };
}

export function canCancelReservation(reservation: StudentReservation, clock: string) {
  return reservation.status === 'confirmed' && reservation.startsAt > clock;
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
  return new Intl.DateTimeFormat(overviewLocales[language], {
    timeZone: 'Africa/Casablanca',
    weekday: long ? 'long' : undefined,
    day: 'numeric',
    month: long ? 'long' : 'short',
    year: long ? 'numeric' : undefined,
  }).format(new Date(`${value.slice(0, 10)}T12:00:00Z`));
}

export function bookingHour(value: string) {
  return value.slice(11, 16);
}

export function endsNextDay(reservation: Pick<StudentReservation, 'startsAt' | 'endsAt'>) {
  return reservation.startsAt.slice(0, 10) !== reservation.endsAt.slice(0, 10);
}
