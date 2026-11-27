import { locales } from '../../i18n/languages';
import type { StudentLanguage } from '../../i18n/student';
import type { StudentActivityData, StudentNotification } from './studentTypes';

function safeCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function activitySummary(data: StudentActivityData, upcomingBookings: number) {
  const completedSessions = safeCount(data.completedSessions);
  const reservedHours = safeCount(data.reservedHours);
  const preferredTotal = data.preferredRoomTypes.reduce(
    (total, item) => total + safeCount(item.count),
    0,
  );
  return {
    completedSessions,
    reservedHours,
    upcomingBookings: safeCount(upcomingBookings),
    bookings: data.bookings,
    cancelled: data.cancelled,
    cancellationRate: data.cancellationRate,
    preferredTotal,
  };
}

export function notificationRelativeTime(
  notification: StudentNotification,
  clock: string,
  language: StudentLanguage,
  labels: { justNow: string },
) {
  const created = Date.parse(notification.createdAt);
  const difference = Math.max(0, Date.parse(clock) - created);
  if (difference < 60_000) return labels.justNow;

  const relative = new Intl.RelativeTimeFormat(locales[language], { numeric: 'always' });
  if (difference < 3_600_000) return relative.format(-Math.floor(difference / 60_000), 'minute');
  if (difference < 86_400_000) return relative.format(-Math.floor(difference / 3_600_000), 'hour');
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: 'Africa/Casablanca', day: 'numeric', month: 'long', year: 'numeric',
  }).format(created);
}
