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
  // Outside every range below unless a test names it.
  const LATER = "2030-01-01";
  // The narrowest card's plot is about 354px; a date such as "28 May" is about 40px wide.
  const MIN_LABEL_SHARE = 0.12;

  const closestLabels = (flags: readonly boolean[]) => {
    const kept = indexesOf(flags);
    return Math.min(...kept.slice(1).map((i, k) => i - kept[k]));
  };

  it("labels every day of a range of 7 days or fewer", () => {
    expect(labelledDays(range("2026-12-03", 7), "2026-12-09")).toEqual(Array(7).fill(true));
    expect(labelledDays(range("2026-12-09", 1), "2026-12-09")).toEqual([true]);
  });

  it("labels the first and last days and the Mondays between that sit clear of both", () => {
    // 28 Oct to 9 Dec 2026: Mondays at 5 and 40 sit too close to an end; 12, 19, 26 and 33 are kept.
    expect(indexesOf(labelledDays(range("2026-10-28", 43), "2026-12-09"))).toEqual([0, 12, 19, 26, 33, 42]);
  });

  it("thins the Mondays of a long range to a few evenly spaced weeks", () => {
    const days = range("2026-01-07", 300);
    const between = indexesOf(labelledDays(days, LATER)).slice(1, -1);

    expect(between.length).toBeGreaterThanOrEqual(4);
    expect(between.length).toBeLessThanOrEqual(6);
    expect(between.every((i) => startOfDay(days[i]).getDay() === MONDAY)).toBe(true);
    expect(new Set(between.slice(1).map((i, k) => i - between[k])).size).toBe(1);
    expect(between[0]).toBeGreaterThan(days.length * 0.15);
    expect(between.at(-1)).toBeLessThan(days.length * 0.85);
  });

  it.each([43, 58, 62, 70, 80, 124, 130, 137, 186, 200, 202, 366])(
    "keeps the dates of a %i-day range at least the minimum share of it apart",
    (length) => {
      for (const from of range("2026-01-05", 7)) {
        const labelled = labelledDays(range(from, length), LATER);
        expect(closestLabels(labelled)).toBeGreaterThanOrEqual(length * MIN_LABEL_SHARE);
      }
    },
  );

  it("labels today where it falls in a range running past it, clear of the Mondays around it", () => {
    // 28 Oct 2026 to 6 Jan 2027, today 9 Dec at 42.
    const days = range("2026-10-28", 71);
    const labelled = labelledDays(days, "2026-12-09");

    expect(labelled[42]).toBe(true);
    expect(labelled[0] && labelled[70]).toBe(true);
    expect(closestLabels(labelled)).toBeGreaterThanOrEqual(days.length * MIN_LABEL_SHARE);
  });

  it.each([
    ["first", "2026-10-29", 1, 0],
    ["last", "2026-12-08", 41, 42],
  ])("gives today's date the place of the %s day when it sits too close to it", (_, today, todayAt, endAt) => {
    const labelled = labelledDays(range("2026-10-28", 43), today);

    expect(labelled[todayAt]).toBe(true);
    expect(labelled[endAt]).toBe(false);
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
