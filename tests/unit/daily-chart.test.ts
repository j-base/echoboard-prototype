import { describe, expect, it } from "vitest";
import { axisTicks, chartCaption, labelledDays } from "@/lib/daily-chart";
import { addDays, startOfDay, type LocalDate } from "@/lib/local-date";

const MONDAY = 1;

function range(from: LocalDate, length: number): LocalDate[] {
  return Array.from({ length }, (_, i) => addDays(from, i));
}

const indexesOf = (flags: readonly boolean[]) => flags.flatMap((flag, i) => (flag ? [i] : []));

describe("axisTicks", () => {
  it.each([
    [0, [0, 1, 2]],
    [1, [0, 1, 2]],
    [2, [0, 1, 2]],
    [3, [0, 1, 2, 3]],
    [4, [0, 1, 2, 3, 4]],
    [5, [0, 2, 4, 6]],
    [9, [0, 5, 10]],
    [23, [0, 10, 20, 30]],
  ])("runs whole steps from 0 past a top count of %i: %j", (top, ticks) => {
    expect(axisTicks(top)).toEqual(ticks);
  });
});

describe("labelledDays", () => {
  it("labels every day of a range of 7 days or fewer", () => {
    expect(labelledDays(range("2026-12-03", 7))).toEqual(Array(7).fill(true));
    expect(labelledDays(range("2026-12-09", 1))).toEqual([true]);
  });

  it("labels the first and last days and the Mondays between that sit clear of both", () => {
    // 28 Oct to 9 Dec 2026: Mondays at 5 and 40 sit too close to an end; 12, 19, 26 and 33 are kept.
    expect(indexesOf(labelledDays(range("2026-10-28", 43)))).toEqual([0, 12, 19, 26, 33, 42]);
  });

  it("thins the Mondays of a long range to a few evenly spaced weeks", () => {
    const days = range("2026-01-07", 300);
    const between = indexesOf(labelledDays(days)).slice(1, -1);

    expect(between.length).toBeGreaterThanOrEqual(4);
    expect(between.length).toBeLessThanOrEqual(6);
    expect(between.every((i) => startOfDay(days[i]).getDay() === MONDAY)).toBe(true);
    expect(new Set(between.slice(1).map((i, k) => i - between[k])).size).toBe(1);
    expect(between[0]).toBeGreaterThan(days.length * 0.15);
    expect(between.at(-1)).toBeLessThan(days.length * 0.85);
  });
});

describe("chartCaption", () => {
  it.each<[string, { day: LocalDate; count: number }[], string]>([
    ["no items", [{ day: "2026-03-01", count: 0 }, { day: "2026-03-02", count: 0 }], "No feedback in these dates"],
    ["one item", [{ day: "2026-03-01", count: 0 }, { day: "2026-03-02", count: 1 }], "1 item, busiest day 2 Mar with 1"],
    [
      "a tie, which names its first day",
      [{ day: "2026-03-01", count: 2 }, { day: "2026-03-02", count: 1 }, { day: "2026-03-03", count: 2 }],
      "5 items, busiest day 1 Mar with 2",
    ],
  ])("words %s", (_, daily, caption) => {
    expect(chartCaption(daily)).toBe(caption);
  });
});
