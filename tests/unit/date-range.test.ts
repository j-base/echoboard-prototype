import { describe, expect, it } from "vitest";
import type { LocalDate } from "@/lib/local-date";
import { parseDateRange, type DateRange, type RangeChoice } from "@/server/queries/date-range";

const TODAY = "2026-12-07";
const FIRST_DAY = "2026-10-26";

const NOT_REAL = "Choose real from and to dates.";
const FROM_AFTER_TO = "The from date must be on or before the to date.";
const TOO_FAR_APART = "Choose dates up to a year apart.";

const ok = (choice: RangeChoice, from: LocalDate, to: LocalDate): DateRange => ({ ok: true, choice, from, to });
const refused = (error: string): DateRange => ({ ok: false, choice: "custom", error });
const custom = (from?: string, to?: string) => ({ range: "custom", from, to });

type Row = [name: string, q: Parameters<typeof parseDateRange>[0], firstDay: LocalDate | null, expected: DateRange];

describe("parseDateRange", () => {
  it.each<Row>([
    ["no range as every day from the first item's", {}, FIRST_DAY, ok("all", FIRST_DAY, TODAY)],
    ["all, ignoring from and to", { ...custom("2026-01-01", "2026-01-02"), range: "all" }, FIRST_DAY, ok("all", FIRST_DAY, TODAY)],
    ["all with no items as today alone", { range: "all" }, null, ok("all", TODAY, TODAY)],
    ["7d as today and the 6 days before", { range: "7d", from: "2026-01-01" }, FIRST_DAY, ok("7d", "2026-12-01", TODAY)],
    ["30d as today and the 29 days before", { range: "30d" }, FIRST_DAY, ok("30d", "2026-11-08", TODAY)],
    ["custom dates on one day", custom("2026-11-02", "2026-11-02"), FIRST_DAY, ok("custom", "2026-11-02", "2026-11-02")],
    ["custom dates 366 days apart", custom("2025-12-07", "2026-12-08"), FIRST_DAY, ok("custom", "2025-12-07", "2026-12-08")],
    ["custom dates with from after to", custom("2026-11-03", "2026-11-02"), FIRST_DAY, refused(FROM_AFTER_TO)],
    ["custom dates 366 days apart ending in year 9999", custom("9998-12-30", "9999-12-31"), FIRST_DAY, ok("custom", "9998-12-30", "9999-12-31")],
    ["custom dates inside year 9999", custom("9999-01-01", "9999-01-05"), FIRST_DAY, ok("custom", "9999-01-01", "9999-01-05")],
    ["custom dates 367 days apart", custom("2025-12-07", "2026-12-09"), FIRST_DAY, refused(TOO_FAR_APART)],
    ["the custom from date 2026-02-30", custom("2026-02-30", "2026-03-05"), FIRST_DAY, refused(NOT_REAL)],
    ["custom dates with to missing", custom("2026-11-02"), FIRST_DAY, refused(NOT_REAL)],
    ["custom dates with a five-digit year", custom("20261-01-01", "20261-01-02"), FIRST_DAY, refused(NOT_REAL)],
    ["the range week", { ...custom("2026-11-02", "2026-11-03"), range: "week" }, FIRST_DAY, refused(NOT_REAL)],
  ])("reads %s", (_name, q, firstDay, expected) => {
    expect(parseDateRange(q, TODAY, firstDay)).toEqual(expected);
  });
});
