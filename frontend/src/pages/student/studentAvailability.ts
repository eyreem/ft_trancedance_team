import type { BookingInterval, RoomType, WeeklyAvailability } from './studentTypes';

export const campusTimezone = 'Africa/Casablanca';
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: campusTimezone, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function addDays(value: string, amount: number) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount, 12)).toISOString().slice(0, 10);
}

export function campusDate(value: string | number | Date = new Date()) {
  const parts = Object.fromEntries(dateFormat.formatToParts(new Date(value)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// This calendar is used for display while the server's booking policy is unavailable.
export function campusMonday(value: string | number | Date = new Date()) {
  const date = campusDate(value);
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

export function roomDuration(type: RoomType) {
  return type === 'study' ? 4 : 1;
}

export function canSelectInterval(
  interval: BookingInterval,
  policy: WeeklyAvailability,
  type: RoomType,
  date: string,
  now: number,
) {
  const start = Date.parse(interval.startsAt);
  const end = Date.parse(interval.endsAt);
  const weekStart = Date.parse(policy.weekStartsAt);
  const weekEnd = Date.parse(policy.weekEndsAt);
  return interval.eligible && !interval.reason
    && now >= weekStart && now < weekEnd && start > now && start < weekEnd
    && date === policy.date && interval.localStart.slice(0, 10) === date
    && start === Date.parse(interval.localStart) && end === Date.parse(interval.localEnd)
    && end - start === roomDuration(type) * 3600000;
}
