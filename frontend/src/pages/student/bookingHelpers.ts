import { locales } from '../../i18n/languages';
import type { StudentLanguage } from '../../i18n/student';
import type { StudentReservation } from './studentTypes';
import { campusDate, campusTimezone } from './studentAvailability';

type Interval = Pick<StudentReservation, 'startsAt' | 'endsAt'> & { localStart?: string; localEnd?: string };

export function reservationGroups(reservations: StudentReservation[], clock: string) {
  const now = Date.parse(clock);
  return {
    pending: reservations.filter((item) => item.status === 'pending'),
    rejected: reservations.filter((item) => item.status === 'rejected'),
    upcoming: reservations.filter((item) => item.status === 'confirmed' && Date.parse(item.startsAt) > now),
    past: reservations.filter((item) =>
      item.status === 'completed' || (item.status === 'confirmed' && Date.parse(item.endsAt) <= now))
      .map((item) => ({ ...item, status: 'completed' as const })),
    current: reservations.filter((item) => item.status === 'confirmed'
      && Date.parse(item.startsAt) <= now && Date.parse(item.endsAt) > now),
    cancelled: reservations.filter((item) => item.status === 'cancelled'),
  };
}

export function canCancelReservation(reservation: StudentReservation, clock: string) {
  return (reservation.status === 'confirmed' || reservation.status === 'pending')
    && Date.parse(reservation.startsAt) > Date.parse(clock);
}

export function formatBookingDate(value: string, language: StudentLanguage, long = true) {
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone,
    weekday: long ? 'long' : undefined,
    day: 'numeric',
    month: long ? 'long' : 'short',
    year: long ? 'numeric' : undefined,
  }).format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value));
}

export function bookingHour(value: string, language: StudentLanguage) {
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value));
}

export function formatInterval({ startsAt, endsAt, localStart, localEnd }: Interval, language: StudentLanguage, showDate = false) {
  const startDate = localStart ? localStart.slice(0, 10) : campusDate(startsAt);
  const endDate = localEnd ? localEnd.slice(0, 10) : campusDate(endsAt);
  const digits = new Intl.NumberFormat(locales[language], { minimumIntegerDigits: 2 });
  const localHour = (value: string) => value.slice(11, 16).split(':').map((part) => digits.format(Number(part))).join(':');
  const start = localStart ? localHour(localStart) : bookingHour(startsAt, language);
  const end = localEnd ? localHour(localEnd) : bookingHour(endsAt, language);
  if (startDate === endDate) return showDate ? `${formatBookingDate(startDate, language)} · ${start}–${end}` : `${start}–${end}`;
  return `${formatBookingDate(startDate, language, showDate)} · ${start} – ${formatBookingDate(endDate, language, showDate)} · ${end}`;
}

export function formatDuration(hours: number, language: StudentLanguage) {
  return new Intl.NumberFormat(locales[language], {
    style: 'unit', unit: 'hour', unitDisplay: 'long', maximumFractionDigits: 2,
  }).format(hours);
}

export function bookingDuration({ startsAt, endsAt }: Interval, language: StudentLanguage) {
  return formatDuration((Date.parse(endsAt) - Date.parse(startsAt)) / 3600000, language);
}
