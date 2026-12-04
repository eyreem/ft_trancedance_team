import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";

export const CAMPUS_TIMEZONE = "Africa/Casablanca";
export const HOUR_MS = 3_600_000;
export const DAILY_BOOKING_LIMIT = 1;
export const WEEKLY_BOOKING_LIMIT = 3;
export const BOOKING_HOURS = { meeting: 1, study: 4 } as const;
export const STUDY_START_HOURS = [8, 12, 16];
export const LATE_CANCELLATION_MS = 30 * 60_000;

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: CAMPUS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function localTimestamp(instant: Date): string {
  const parts = Object.fromEntries(
    formatter.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  const local = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
  const offset = Math.round((Date.parse(`${local}Z`) - instant.getTime()) / 60_000);
  const sign = offset >= 0 ? "+" : "-";
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
  const minutes = String(Math.abs(offset) % 60).padStart(2, "0");
  return `${local}${sign}${hours}:${minutes}`;
}

export function campusDate(instant: Date): string {
  return localTimestamp(instant).slice(0, 10);
}

export function withinRoomHours(
  room: { availableHours: number[] },
  start: Date,
  end: Date,
) {
  for (let time = start.getTime(); time < end.getTime(); time += HOUR_MS) {
    const hour = Number(localTimestamp(new Date(time)).slice(11, 13));
    if (!room.availableHours.includes(hour)) return false;
  }
  return true;
}

export function calendarDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Use a valid calendar date in YYYY-MM-DD format",
    );
  }
  return date;
}

export function addDays(value: string, days: number): string {
  const date = calendarDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function campusMidnight(value: string): Date {
  const target = calendarDate(value).getTime();
  let instant = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const local = Date.parse(localTimestamp(new Date(instant)).slice(0, 19) + "Z");
    const correction = target - local;
    if (correction === 0) return new Date(instant);
    instant += correction;
  }
  throw new AppException(400, ErrorCode.VALIDATION_ERROR, "This campus date has no valid midnight");
}

export function campusWeek(now: Date) {
  const today = campusDate(now);
  const weekday = calendarDate(today).getUTCDay();
  const startDate = addDays(today, -((weekday + 6) % 7));
  const nextMonday = addDays(startDate, 7);
  return {
    startDate,
    endDate: addDays(startDate, 6),
    from: campusMidnight(startDate),
    to: campusMidnight(nextMonday),
    days: Array.from({ length: 7 }, (_, index) => addDays(startDate, index)),
  };
}

export function parseInstant(value: string): Date {
  const instant = new Date(value);
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(instant.getTime())) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Use an ISO timestamp with Z or an explicit UTC offset",
    );
  }
  return instant;
}

export function validateStart(value: string, now: Date): Date {
  const start = parseInstant(value);
  const week = campusWeek(now);
  if (start.getUTCMinutes() || start.getUTCSeconds() || start.getUTCMilliseconds()) {
    throw new AppException(400, ErrorCode.VALIDATION_ERROR, "Bookings must start on a full hour");
  }
  if (start <= now || start < week.from || start >= week.to) {
    throw new AppException(
      400,
      ErrorCode.BOOKING_OUTSIDE_WEEK,
      "Choose a future time in the current campus week, Monday to Sunday",
    );
  }
  return start;
}

export function bookingInterval(value: string, type: "meeting" | "study", now: Date) {
  const startsAt = validateStart(value, now);
  if (
    type === "study" &&
    !STUDY_START_HOURS.includes(Number(localTimestamp(startsAt).slice(11, 13)))
  )
    throw new AppException(
      400,
      ErrorCode.STUDY_SESSION_REQUIRED,
      "Choose a study session: 08:00–12:00, 12:00–16:00 or 16:00–20:00",
    );
  const endsAt = new Date(startsAt.getTime() + BOOKING_HOURS[type] * HOUR_MS);
  const date = campusDate(startsAt);
  if (endsAt > campusMidnight(addDays(date, 1)) || endsAt > campusWeek(now).to) {
    throw new AppException(
      400,
      ErrorCode.BOOKING_CROSSES_DAY,
      "The complete booking must finish by midnight on the selected campus day",
    );
  }
  return { startsAt, endsAt };
}

export function hourlySlots(date: string, now: Date, type: "meeting" | "study" = "meeting") {
  const midnight = campusMidnight(date);
  const endOfDay = campusMidnight(addDays(date, 1));
  const week = campusWeek(now);
  const slots = [];
  for (let time = midnight.getTime(); time < endOfDay.getTime(); time += HOUR_MS) {
    const end = new Date(time + BOOKING_HOURS[type] * HOUR_MS);
    if (time <= now.getTime() || time < week.from.getTime() || end > endOfDay || end > week.to)
      continue;
    const start = new Date(time);
    if (
      type === "study" &&
      !STUDY_START_HOURS.includes(Number(localTimestamp(start).slice(11, 13)))
    )
      continue;
    slots.push({
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      localStart: localTimestamp(start),
      localEnd: localTimestamp(end),
    });
  }
  return slots;
}
