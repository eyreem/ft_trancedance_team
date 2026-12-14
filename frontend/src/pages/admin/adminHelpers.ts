import { useEffect, useState } from 'react';
import { apiErrorMessage } from '../../language/translations/apiErrors';
import { locales, type Language } from '../../language/languages';

import { campusTimezone } from '../../campusTime';

export const pageSize = 20;

export function errorCode(error: unknown, fallback: string)
{
  return error instanceof Error ? error.message : fallback;
}

export function errorText(code: string, language: Language)
{
  return apiErrorMessage(code, language) || code;
}

export function useNow()
{
  const [now, setNow] = useState(Date.now);

  useEffect(() =>
  {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}

export function isCompleteDate(value: string)
{
  return value.length === 10 && value >= '1000' && value < '9999';
}

export function formatDate(value: string, language: Language)
{
  let dateValue = value;
  if (value.length === 10) dateValue = `${value}T12:00:00Z`;
  const date = new Date(dateValue);
  if (!Number.isFinite(date.getTime())) return '—';
  const options: Intl.DateTimeFormatOptions = {
    timeZone: campusTimezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  };

  if (value.length > 10) {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.hourCycle = 'h23';
  }

  return new Intl.DateTimeFormat(locales[language], options).format(date);
}

export function formatDay(value: string, language: Language)
{
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }).format(new Date(value));
}

export function formatTime(value: string, language: Language)
{
  return new Intl.DateTimeFormat(locales[language], {
    timeZone: campusTimezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value));
}
