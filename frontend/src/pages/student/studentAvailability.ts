import type { ReservationSelection, StudentRoom } from './studentTypes';

export const campusTimezone = 'Africa/Casablanca' as const;

export function addDays(value: string, amount: number) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + amount, 12));
  return date.toISOString().slice(0, 10);
}

export function hourLabel(hour: number) {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function createReservationSelection(
  room: StudentRoom,
  date: string,
  startHour: number,
  bookedHours: ReadonlySet<number>,
  noAvailability = false,
): ReservationSelection | null {
  if (
    startHour < 0 ||
    startHour > 23 ||
    bookedHours.has(startHour) ||
    noAvailability ||
    !room.active
  ) {
    return null;
  }
  const endHour = (startHour + 1) % 24;
  const endDate = startHour === 23 ? addDays(date, 1) : date;
  return {
    room,
    date,
    startHour,
    startsAt: `${date}T${hourLabel(startHour)}:00`,
    endsAt: `${endDate}T${hourLabel(endHour)}:00`,
    timezone: campusTimezone,
  };
}

export function campusDate(value: string | number | Date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: campusTimezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
