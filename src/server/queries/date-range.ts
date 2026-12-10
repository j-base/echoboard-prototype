import { addDays, daysBetween, localDay, startOfDay, type LocalDate } from "@/lib/local-date";

export type RangeChoice = "all" | "7d" | "30d" | "custom";
export type DateRange =
  | { ok: true; choice: RangeChoice; from: LocalDate; to: LocalDate }
  | { ok: false; choice: RangeChoice; error: string };

const NOT_REAL_DATES = "Choose real from and to dates.";
const FROM_AFTER_TO = "The from date must be on or before the to date.";
const TOO_FAR_APART = "Choose dates up to a year apart.";

// Today is one of the days, so the last 7 days start 6 days before it.
const DAYS_BEFORE_TODAY = { "7d": 6, "30d": 29 } as const;

// A year apart even across a leap day. Chosen dates have no other bound, so their daily chart would
// have none; all dates are bounded by the first item's arrival.
const MAX_DAYS_APART = 366;

const DATE_FORM = /^\d{4}-\d{2}-\d{2}$/;

// A day that does not exist, such as 2026-02-30, rolls over into the next month and so reads back differently.
function isRealDate(value: string | undefined): value is LocalDate {
  return value !== undefined && DATE_FORM.test(value) && localDay(startOfDay(value)) === value;
}

const refused = (error: string): DateRange => ({ ok: false, choice: "custom", error });

/** Reads the dashboard's range from its query string; anything it does not accept is refused. */
export function parseDateRange(
  q: { range?: string; from?: string; to?: string },
  today: LocalDate,
  firstDay: LocalDate | null,
): DateRange {
  const { range, from, to } = q;
  if (range === undefined || range === "all") {
    return { ok: true, choice: "all", from: firstDay ?? today, to: today };
  }
  if (range === "7d" || range === "30d") {
    return { ok: true, choice: range, from: addDays(today, -DAYS_BEFORE_TODAY[range]), to: today };
  }
  if (range !== "custom") return refused(NOT_REAL_DATES);
  if (!isRealDate(from) || !isRealDate(to)) return refused(NOT_REAL_DATES);
  if (from > to) return refused(FROM_AFTER_TO);
  if (daysBetween(from, to) > MAX_DAYS_APART) return refused(TOO_FAR_APART);
  return { ok: true, choice: "custom", from, to };
}
