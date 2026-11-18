import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";

export const CAMPUS_TIMEZONE = "Africa/Casablanca";
export const HOUR_MS = 60 * 60 * 1000;
export const BOOKING_WINDOW_MS = 14 * 24 * HOUR_MS;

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
    formatter.formatToParts(instant).map((p) => [p.type, p.value]),
  );
  const local = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
  const offset = Math.round(
    (Date.parse(`${local}Z`) - instant.getTime()) / 60_000,
  );
  const sign = offset >= 0 ? "+" : "-";
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
  const minutes = String(Math.abs(offset) % 60).padStart(2, "0");
  return `${local}${sign}${hours}:${minutes}`;
}

export function parseInstant(value: string): Date {
  const instant = new Date(value);
  if (
    !/(Z|[+-]\d{2}:\d{2})$/i.test(value) ||
    !Number.isFinite(instant.getTime())
  ) {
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
  const difference = start.getTime() - now.getTime();
  if (
    start.getUTCMinutes() !== 0 ||
    start.getUTCSeconds() !== 0 ||
    start.getUTCMilliseconds() !== 0
  ) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Bookings must start on a full hour",
    );
  }
  if (difference <= 0 || difference > BOOKING_WINDOW_MS) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Choose a future slot within the next 14 days",
    );
  }
  return start;
}

export function hourlySlots(date: string, now: Date) {
  const midnightUtc = Date.parse(`${date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(midnightUtc) ||
    new Date(midnightUtc).toISOString().slice(0, 10) !== date
  ) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Use a valid calendar date in YYYY-MM-DD format",
    );
  }
  const slots = [];
  // Walk real UTC instants. A repeated local hour appears twice with different
  // offsets; a nonexistent local hour never appears at all.
  for (
    let time = midnightUtc - 12 * HOUR_MS;
    time < midnightUtc + 36 * HOUR_MS;
    time += HOUR_MS
  ) {
    const start = new Date(time);
    const localStart = localTimestamp(start);
    if (
      !localStart.startsWith(date) ||
      time <= now.getTime() ||
      time > now.getTime() + BOOKING_WINDOW_MS
    )
      continue;
    const end = new Date(time + HOUR_MS);
    slots.push({
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      localStart,
      localEnd: localTimestamp(end),
    });
  }
  return slots;
}
