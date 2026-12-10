import { beforeAll, describe, expect, it } from "vitest";
import { addDays, daysBetween, localDay, startOfDay, today } from "@/lib/local-date";

describe("local days", () => {
  beforeAll(() => {
    expect(new Date(2026, 11, 7).getTimezoneOffset()).toBeGreaterThan(0);
    expect(new Date(2026, 2, 7).getTimezoneOffset()).not.toBe(new Date(2026, 2, 9).getTimezoneOffset());
    expect(new Date(2026, 9, 31).getTimezoneOffset()).not.toBe(new Date(2026, 10, 2).getTimezoneOffset());
  });

  it.each([
    ["2026-03-07", 1, "2026-03-08"],
    ["2026-03-08", 1, "2026-03-09"],
    ["2026-10-31", 1, "2026-11-01"],
    ["2026-11-01", 1, "2026-11-02"],
    ["2026-03-10", -6, "2026-03-04"],
  ])("addDays(%s, %i) lands on %s at local midnight around a clock change", (day, n, expected) => {
    const result = addDays(day, n);
    const start = startOfDay(result);

    expect(result).toBe(expected);
    expect([localDay(start), start.getHours(), start.getMinutes()]).toEqual([expected, 0, 0]);
  });

  it.each([
    ["2026-03-07", "2026-03-09", 2],
    ["2028-02-28", "2028-03-01", 2],
    ["9998-12-30", "9999-12-31", 366],
  ])("counts the whole days from %s to %s as %i", (from, to, days) => {
    expect(daysBetween(from, to)).toBe(days);
  });

  it("reads the local calendar day of an evening instant, not its UTC day", () => {
    const evening = new Date(2026, 11, 7, 20, 30);

    expect(evening.toISOString().slice(0, 10)).toBe("2026-12-08");
    expect(localDay(evening)).toBe("2026-12-07");
    expect(today(evening)).toBe("2026-12-07");
  });
});
