import { locales } from '../../i18n/languages';
import type { StudentLanguage } from '../../i18n/student';
import type { StudentNotification } from './studentTypes';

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
