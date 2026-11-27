import { locales } from '../../i18n/languages';
import type { StudentLanguage } from '../../i18n/student';
import type { StudentActivityData, StudentNotification } from './studentTypes';

function safeCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function activitySummary(data: StudentActivityData, upcomingBookings: number) {
  const completedSessions = safeCount(data.completedSessions);
  const reservedHours = safeCount(data.reservedHours);
  const pastBookings = safeCount(data.pastBookings);
  const cancelledPastBookings = Math.min(pastBookings, safeCount(data.cancelledPastBookings));
  const cancellationRate = pastBookings ? cancelledPastBookings / pastBookings : 0;
  const preferredTotal = data.preferredRoomTypes.reduce(
    (total, item) => total + safeCount(item.count),
    0,
  );
  return {
    completedSessions,
    reservedHours,
    upcomingBookings: safeCount(upcomingBookings),
    pastBookings,
    cancelledPastBookings,
    cancellationRate,
    preferredTotal,
  };
}

export function notificationRelativeTime(
  notification: StudentNotification,
  clock: string,
  language: StudentLanguage,
  labels: { justNow: string; hoursAgo: string; yesterday: string },
) {
  const instant = (value: string) => Date.parse(/(Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + 'Z');
  const created = instant(notification.createdAt);
  const now = instant(clock);
  const difference = Math.max(0, now - created);
  const hours = Math.floor(difference / 3600000);
  if (hours < 1) return labels.justNow;
  if (hours < 24) return labels.hoursAgo.replace('{count}', String(hours));
  if (hours < 48) return labels.yesterday;
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: 'Africa/Casablanca',
    day: 'numeric',
    month: 'long',
  }).format(new Date(created));
}

export function unreadNotificationCount(notifications: StudentNotification[]) {
  return notifications.filter((notification) => !notification.read).length;
}

export function markNotificationReadInList(
  notifications: StudentNotification[],
  notificationId: string,
) {
  return notifications.map((notification) =>
    notification.id === notificationId ? { ...notification, read: true } : notification,
  );
}

export function markAllNotificationsReadInList(notifications: StudentNotification[]) {
  return notifications.map((notification) => ({ ...notification, read: true }));
}
