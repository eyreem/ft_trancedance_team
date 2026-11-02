import type { AdminLanguage } from '../types/admin';
import { overviewLocales } from '../i18n/overview';

export const campusTimezone = 'Africa/Casablanca';

export function formatDate(value: string, language: AdminLanguage) {
  const date = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  if (!Number.isFinite(date.getTime())) return '—';
  return new Intl.DateTimeFormat(overviewLocales[language], {
    timeZone: campusTimezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(value.length > 10 ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' as const } : {}),
  }).format(date);
}
