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

export function campusMonday(value: string | number | Date = new Date()) {
  const date = campusDate(value);
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}


export function campusMidnight(day: string, daysLater = 0) {
  const utc = Date.parse(`${day}T00:00:00Z`) + daysLater * 86400000;
  const targetDay = new Date(utc).toISOString().slice(0, 10);
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: campusTimezone, timeZoneName: 'longOffset',
  }).formatToParts(utc);
  const offset = parts.find((part) => part.type === 'timeZoneName')!.value;
  const zone = offset === 'GMT' ? 'Z' : offset.replace('GMT', '');
  return new Date(`${targetDay}T00:00:00${zone}`).toISOString();
}
