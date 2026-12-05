import {
  bookingInterval,
  campusMidnight,
  campusWeek,
  HOUR_MS,
  hourlySlots,
  localTimestamp,
  validateStart,
  withinRoomHours,
  hasStudyHours,
} from "./booking-time.js";
import { remainingPlaces } from "./booking-policy.js";

describe("Fixed campus week and booking durations", () => {
  it.each([
    { hours: [], enabled: false },
    { hours: [9, 10, 11], enabled: false },
    { hours: [9, 10, 12, 13], enabled: false },
    { hours: [9, 10, 11, 12], enabled: true },
    { hours: [23, 20, 22, 21], enabled: true },
    { hours: [21, 22, 23, 0], enabled: false },
  ])("checks whether study hours can fit a complete session: $hours", ({ hours, enabled }) => {
    expect(hasStudyHours(hours)).toBe(enabled);
  });
  it.each(["2026-02-15", "2026-03-22"])("keeps four-hour study durations across the clock change on %s", (date) => {
    const slots = hourlySlots(date, new Date(date + "T00:00:00Z"), "study");
    expect(slots.every((slot) => Date.parse(slot.endsAt) - Date.parse(slot.startsAt) === 4 * HOUR_MS)).toBe(true);
    expect(slots.every((slot) => new Date(slot.endsAt) <= campusMidnight(date === "2026-02-15" ? "2026-02-16" : "2026-03-23"))).toBe(true);
  });

  it("counts simultaneous seats rather than adding adjacent legacy bookings", () => {
    const period = (start: number, end: number) => ({
      startsAt: new Date(`2026-04-21T${String(start).padStart(2, "0")}:00:00Z`),
      endsAt: new Date(`2026-04-21T${String(end).padStart(2, "0")}:00:00Z`),
    });
    const room = { type: "study" as const, capacity: 4 };
    const slot = period(11, 15);
    expect(remainingPlaces(room, [period(10, 13), period(13, 17)], slot.startsAt, slot.endsAt)).toBe(3);
    expect(remainingPlaces(room, [period(10, 14), period(12, 17)], slot.startsAt, slot.endsAt)).toBe(2);
    expect(remainingPlaces({ type: "meeting", capacity: 20 }, [slot], slot.startsAt, slot.endsAt)).toBe(0);
  });
  it("uses the campus date even while UTC is still Sunday", () => {
    const week = campusWeek(new Date("2026-04-19T23:30:00Z"));
    expect(week.startDate).toBe("2026-04-20");
    expect(week.endDate).toBe("2026-04-26");
    expect(week.from.toISOString()).toBe("2026-04-19T23:00:00.000Z");
    expect(week.to.toISOString()).toBe("2026-04-26T23:00:00.000Z");
    expect(week.days).toHaveLength(7);
  });

  it("provides every real hour on a future normal campus day", () => {
    const slots = hourlySlots("2026-04-21", new Date("2026-04-20T10:30:00Z"));
    expect(slots).toHaveLength(24);
    expect(new Set(slots.map((slot) => slot.startsAt)).size).toBe(24);
    expect(slots.at(-1)?.localEnd).toBe("2026-04-22T00:00:00+01:00");
  });

  it("offers four-hour study bookings starting on every full hour up to 20:00", () => {
    const slots = hourlySlots(
      "2026-04-21",
      new Date("2026-04-20T10:30:00Z"),
      "study",
    );
    expect(slots).toHaveLength(21);
    expect(slots.map((slot) => slot.localStart.slice(11,16))).toContain("09:00");
    expect(slots.map((slot) => slot.localStart.slice(11,16))).toContain("10:00");
    expect(
      slots.every(
        (slot) =>
          Date.parse(slot.endsAt) - Date.parse(slot.startsAt) === 4 * HOUR_MS,
      ),
    ).toBe(true);
    expect(slots.at(-1)?.localStart).toContain("T20:00:00");
    expect(slots.at(-1)?.localEnd).toContain("T00:00:00");
  });

  it("requires every hour of a study booking to be enabled by the administrator", () => {
    const slots = hourlySlots("2026-04-21", new Date("2026-04-20T10:30:00Z"), "study");
    const room = { availableHours: [9, 10, 11, 12, 13] };
    const available = slots.filter((slot) => withinRoomHours(room, new Date(slot.startsAt), new Date(slot.endsAt)));
    expect(available.map((slot) => slot.localStart.slice(11, 16))).toEqual(["09:00", "10:00"]);
    expect(withinRoomHours({ availableHours: [9, 10, 12, 13] }, new Date(available[0].startsAt), new Date(available[0].endsAt))).toBe(false);
    expect(slots.filter((slot) => withinRoomHours({ availableHours: [] }, new Date(slot.startsAt), new Date(slot.endsAt)))).toEqual([]);
  });

  it("distinguishes repeated hours and a 169-hour campus week", () => {
    const slots = hourlySlots("2026-02-15", new Date("2026-02-14T00:00:00Z"));
    const repeated = slots.filter((slot) =>
      slot.localStart.startsWith("2026-02-15T02:00"),
    );
    expect(slots).toHaveLength(25);
    expect(repeated.map((slot) => slot.localStart)).toEqual([
      "2026-02-15T02:00:00+01:00",
      "2026-02-15T02:00:00+00:00",
    ]);
    const week = campusWeek(new Date("2026-02-14T00:00:00Z"));
    expect((+week.to - +week.from) / HOUR_MS).toBe(169);
  });

  it("omits the nonexistent hour and handles a 167-hour campus week", () => {
    const now = new Date("2026-03-21T00:00:00Z");
    const slots = hourlySlots("2026-03-22", now);
    expect(slots).toHaveLength(23);
    expect(
      slots.some((slot) => slot.localStart.startsWith("2026-03-22T02:00")),
    ).toBe(false);
    expect((+campusWeek(now).to - +campusWeek(now).from) / HOUR_MS).toBe(167);
  });

  it("excludes past times and next-week dates without a rolling horizon", () => {
    const now = new Date("2026-11-23T09:30:00Z");
    expect(hourlySlots("2026-11-30", now)).toEqual([]);
    expect(hourlySlots("2026-11-22", now)).toEqual([]);
    expect(
      hourlySlots("2026-11-23", now).every(
        (slot) => Date.parse(slot.startsAt) > +now,
      ),
    ).toBe(true);
    expect(() => validateStart("2026-11-30T09:00:00Z", now)).toThrow();
  });

  it.each(["2026-02-30", "2026-13-01", "2026-1-1", "bad"])(
    "rejects invalid dates: %s",
    (date) => {
      expect(() => hourlySlots(date, new Date())).toThrow();
    },
  );

  it("accepts explicit offsets, rejects partial hours and offset-free timestamps", () => {
    const now = new Date("2026-11-23T08:00:00Z");
    expect(validateStart("2026-11-24T12:00:00+01:00", now).toISOString()).toBe(
      "2026-11-24T11:00:00.000Z",
    );
    expect(() => validateStart("2026-11-24T12:00:00", now)).toThrow();
    expect(() => validateStart("2026-11-24T12:30:00Z", now)).toThrow();
    expect(() => validateStart(now.toISOString(), now)).toThrow();
  });

  it("allows the exclusive midnight endpoint, but never crosses it", () => {
    const now = new Date("2026-11-23T08:00:00Z");
    expect(
      bookingInterval(
        "2026-11-29T23:00:00+01:00",
        "meeting",
        now,
      ).endsAt.toISOString(),
    ).toBe("2026-11-29T23:00:00.000Z");
    expect(
      bookingInterval("2026-11-24T16:00:00+00:00", "study", now).endsAt,
    ).toEqual(new Date("2026-11-24T20:00:00+00:00"));
    expect(bookingInterval("2026-11-24T09:00:00+01:00", "study", now).endsAt)
      .toEqual(new Date("2026-11-24T13:00:00+01:00"));
    expect(bookingInterval("2026-11-24T20:00:00+01:00", "study", now).endsAt)
      .toEqual(new Date("2026-11-25T00:00:00+01:00"));
    expect(() =>
      bookingInterval("2026-11-24T21:00:00+00:00", "study", now),
    ).toThrow();
    expect(localTimestamp(campusMidnight("2026-03-22"))).toBe(
      "2026-03-22T00:00:00+00:00",
    );
    expect(localTimestamp(campusMidnight("2026-02-15"))).toBe(
      "2026-02-15T00:00:00+01:00",
    );
  });
});
