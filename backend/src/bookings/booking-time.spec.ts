import {
  BOOKING_WINDOW_MS,
  HOUR_MS,
  hourlySlots,
  localTimestamp,
  validateStart,
} from "./booking-time.js";

describe("Casablanca hourly booking rules", () => {
  it("returns 24 unique hours on a normal future day, including midnight", () => {
    const slots = hourlySlots("2026-04-20", new Date("2026-04-15T10:30:00Z"));
    expect(slots).toHaveLength(24);
    expect(new Set(slots.map((s) => s.startsAt)).size).toBe(24);
    expect(slots.at(-1)?.localEnd).toBe("2026-04-21T00:00:00+01:00");
  });

  it("distinguishes the repeated hour when the clock goes back", () => {
    const slots = hourlySlots("2026-02-15", new Date("2026-02-14T00:00:00Z"));
    expect(slots).toHaveLength(25);
    const repeated = slots.filter((s) =>
      s.localStart.startsWith("2026-02-15T02:00"),
    );
    expect(repeated.map((s) => s.localStart)).toEqual([
      "2026-02-15T02:00:00+01:00",
      "2026-02-15T02:00:00+00:00",
    ]);
    expect(repeated[0].startsAt).not.toBe(repeated[1].startsAt);
  });

  it("omits the nonexistent hour when the clock moves forward", () => {
    const slots = hourlySlots("2026-03-22", new Date("2026-03-21T00:00:00Z"));
    expect(slots).toHaveLength(23);
    expect(slots.some((s) => s.localStart.startsWith("2026-03-22T02:00"))).toBe(
      false,
    );
    expect(
      slots.every(
        (s) => Date.parse(s.endsAt) - Date.parse(s.startsAt) === HOUR_MS,
      ),
    ).toBe(true);
  });

  it("excludes past hours and dates beyond the 14-day horizon", () => {
    const now = new Date("2026-11-15T10:30:00Z");
    expect(
      hourlySlots("2026-11-15", now).every(
        (s) => Date.parse(s.startsAt) > now.getTime(),
      ),
    ).toBe(true);
    expect(hourlySlots("2026-12-01", now)).toEqual([]);
    expect(hourlySlots("2026-11-14", now)).toEqual([]);
  });

  it.each(["2026-02-30", "2026-13-01", "2026-1-1", "bad"])(
    "rejects invalid dates: %s",
    (date) => {
      expect(() => hourlySlots(date, new Date())).toThrow();
    },
  );

  it("accepts explicit offset input and rejects a local time without its offset", () => {
    const now = new Date("2026-11-15T10:00:00Z");
    expect(validateStart("2026-11-16T12:00:00+01:00", now).toISOString()).toBe(
      "2026-11-16T11:00:00.000Z",
    );
    expect(() => validateStart("2026-11-16T12:00:00", now)).toThrow();
    expect(() => validateStart("2026-11-16T12:30:00Z", now)).toThrow();
    expect(() => validateStart(now.toISOString(), now)).toThrow();
    expect(
      validateStart(
        new Date(now.getTime() + BOOKING_WINDOW_MS).toISOString(),
        now,
      ),
    ).toBeInstanceOf(Date);
    expect(() =>
      validateStart(
        new Date(now.getTime() + BOOKING_WINDOW_MS + HOUR_MS).toISOString(),
        now,
      ),
    ).toThrow();
    expect(localTimestamp(new Date("2026-04-20T23:00:00Z"))).toBe(
      "2026-04-21T00:00:00+01:00",
    );
  });
});
