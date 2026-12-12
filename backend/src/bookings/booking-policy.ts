import type { Prisma } from "@prisma/client";
import { AppException } from "../shared/errors/app.exception.js";
import { ErrorCode } from "../shared/errors/error-codes.js";
import {
  BOOKING_HOURS,
  CAMPUS_TIMEZONE,
  LATE_CANCELLATION_MS,
  campusDate,
  campusWeek,
} from "./booking-time.js";

export type BookingPeriod = { startsAt: Date; endsAt: Date };
type WeekBooking = BookingPeriod & {
  roomType: "study" | "meeting";
  cancellationReason: string | null;
};

// How many bookings of one room type a student may make.
export type Limits = { daily: number; weekly: number };

export async function readLimits(db: Prisma.TransactionClient): Promise<Limits> {
  return db.bookingLimits.findUniqueOrThrow({ where: { id: 1 }, select: { daily: true, weekly: true } });
}

export function bookingPolicy(now: Date, limits: Limits) {
  const week = campusWeek(now);
  return {
    timezone: CAMPUS_TIMEZONE,
    week: {
      startsOn: week.startDate,
      endsOn: week.endDate,
      startsAt: week.from.toISOString(),
      endsAt: week.to.toISOString(),
      days: week.days,
    },
    durationMinutes: {
      meeting: BOOKING_HOURS.meeting * 60,
      study: BOOKING_HOURS.study * 60,
    },
    dailyLimitPerType: limits.daily,
    weeklyLimitPerType: limits.weekly,
    cancellationRestoresQuota: true,
    lateCancellationMinutes: LATE_CANCELLATION_MS / 60_000,
    lateCancellationBlocksDay: true,
    studyBookingReserves: "one-seat",
    requiresAdminApproval: false,
  };
}

export async function quotaWeekBookings(db: Prisma.TransactionClient, userId: string, now: Date) {
  const week = campusWeek(now);
  return db.booking.findMany({
    where: {
      userId,
      OR: [
        { status: "confirmed" },
        { status: "cancelled", cancellationReason: "student.cancelled_late" },
      ],
      startsAt: { gte: week.from, lt: week.to },
    },
    select: { startsAt: true, endsAt: true, roomType: true, cancellationReason: true },
  });
}

export function quotaReason(bookings: WeekBooking[], type: "study" | "meeting", start: Date, limits: Limits) {
  const blocked = bookings.some(
    (booking) =>
      booking.cancellationReason === "student.cancelled_late" &&
      campusDate(booking.startsAt) === campusDate(start),
  );
  if (blocked) return ErrorCode.BOOKING_DAY_BLOCKED;
  const sameType = bookings.filter((booking) => booking.roomType === type);
  const dailyCount = sameType.filter(
    (booking) => campusDate(booking.startsAt) === campusDate(start),
  ).length;
  if (dailyCount >= limits.daily) return ErrorCode.DAILY_BOOKING_LIMIT;
  if (sameType.length >= limits.weekly) return ErrorCode.WEEKLY_BOOKING_LIMIT;
  return null;
}

export function assertQuota(bookings: WeekBooking[], type: "study" | "meeting", start: Date, limits: Limits) {
  const reason = quotaReason(bookings, type, start, limits);
  if (reason === ErrorCode.BOOKING_DAY_BLOCKED)
    throw new AppException(
      409,
      reason,
      "Late cancellation prevents new bookings on this campus day",
    );
  if (reason)
    throw new AppException(
      409,
      reason,
      reason === ErrorCode.DAILY_BOOKING_LIMIT
        ? "You reached the daily limit for this room type"
        : "You reached the weekly limit for this room type",
    );
}

export function studentUsage(bookings: WeekBooking[], now: Date, limits: Limits) {
  const policy = bookingPolicy(now, limits);
  const meeting = bookings.filter((booking) => booking.roomType === "meeting").length;
  const study = bookings.filter((booking) => booking.roomType === "study").length;
  return {
    ...policy,
    used: { meeting, study },
    remaining: {
      meeting: Math.max(0, limits.weekly - meeting),
      study: Math.max(0, limits.weekly - study),
    },
    days: policy.week.days.map((date) => {
      const day = bookings.filter((booking) => campusDate(booking.startsAt) === date);
      return {
        date,
        blocked: day.some((booking) => booking.cancellationReason === "student.cancelled_late"),
        meeting: day.filter((booking) => booking.roomType === "meeting").length,
        study: day.filter((booking) => booking.roomType === "study").length,
      };
    }),
  };
}

export function maximumOccupancy(bookings: BookingPeriod[]) {
  const events = bookings.flatMap((booking) => [
    { time: booking.startsAt.getTime(), change: 1 },
    { time: booking.endsAt.getTime(), change: -1 },
  ]);
  events.sort((first, second) => {
    if (first.time === second.time) return first.change - second.change;
    return first.time - second.time;
  });
  let occupied = 0;
  let maximum = 0;
  for (const event of events) {
    occupied += event.change;
    maximum = Math.max(maximum, occupied);
  }
  return maximum;
}

export function remainingPlaces(
  room: { type: "study" | "meeting"; capacity: number },
  bookings: BookingPeriod[],
  start: Date,
  end: Date,
) {
  const overlapping = bookings
    .filter((booking) => booking.startsAt < end && booking.endsAt > start)
    .map((booking) => ({
      startsAt: new Date(Math.max(booking.startsAt.getTime(), start.getTime())),
      endsAt: new Date(Math.min(booking.endsAt.getTime(), end.getTime())),
    }));
  const capacity = room.type === "study" ? room.capacity : 1;
  return Math.max(0, capacity - maximumOccupancy(overlapping));
}
