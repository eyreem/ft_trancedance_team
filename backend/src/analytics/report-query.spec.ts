import { reportRange } from "./report-query.js";

describe("Campus report dates", () => {
  it("includes Monday through the whole current campus day", () => {
    const range = reportRange({}, new Date("2026-04-22T10:00:00Z"));
    expect(range.from.toISOString()).toBe("2026-04-19T23:00:00.000Z");
    expect(range.to.toISOString()).toBe("2026-04-22T23:00:00.000Z");
  });

  it("uses Casablanca's day when UTC is still Sunday", () => {
    const range = reportRange({}, new Date("2026-04-19T23:30:00Z"));
    expect(range.from.toISOString()).toBe("2026-04-19T23:00:00.000Z");
    expect(range.to.toISOString()).toBe("2026-04-20T23:00:00.000Z");
  });

  it("keeps an explicitly requested interval unchanged", () => {
    const range = reportRange({ from: "2026-04-01T10:00:00Z", to: "2026-04-02T11:00:00Z" });
    expect(range.from.toISOString()).toBe("2026-04-01T10:00:00.000Z");
    expect(range.to.toISOString()).toBe("2026-04-02T11:00:00.000Z");
  });
});
