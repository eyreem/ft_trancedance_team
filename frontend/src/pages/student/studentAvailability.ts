import type { BookingInterval, RoomType, WeeklyAvailability } from './studentTypes';

export { campusTimezone, campusDate, campusMonday, addDays } from '../../campusTime';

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
