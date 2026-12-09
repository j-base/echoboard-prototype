import { formatShortDay } from "@/lib/format";
import { startOfDay, type LocalDate } from "@/lib/local-date";

export type DayCount = { day: LocalDate; count: number };

// A quiet range still gets a 0, 1, 2 scale, so one item does not fill the chart's height.
const MIN_AXIS_TOP = 2;
const MAX_TICK_STEPS = 4;
const NICE_STEPS = [1, 2, 5];
const DECADE = 10;

// Every date fits under its day up to a week, even in the narrowest two-column card.
const EVERY_DAY_UP_TO = 7;
const MONDAY = 1;
// On a long range the first and last dates are wider than their day; a date nearer them than this
// share of the range would overlap one in the narrowest card. Positions scale with the range, so a share does.
const END_GAP_SHARE = 0.18;
const MAX_LABELS_BETWEEN = 6;

function tickStep(top: number): number {
  for (let decade = 1; ; decade *= DECADE) {
    const step = NICE_STEPS.map((nice) => nice * decade).find((s) => Math.ceil(top / s) <= MAX_TICK_STEPS);
    if (step !== undefined) return step;
  }
}

/** Whole-number ticks from 0 to at least the top count, never fewer than 0, 1 and 2. */
export function axisTicks(topCount: number): number[] {
  const top = Math.max(MIN_AXIS_TOP, topCount);
  const step = tickStep(top);
  const steps = Math.ceil(top / step);
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
}

/** Which days get a date under them: every day of a week, else the ends and Mondays clear of them. */
export function labelledDays(days: readonly LocalDate[]): boolean[] {
  if (days.length <= EVERY_DAY_UP_TO) return days.map(() => true);
  const last = days.length - 1;
  const gap = Math.ceil(days.length * END_GAP_SHARE);
  const mondays = days.flatMap((day, i) =>
    i >= gap && i <= last - gap && startOfDay(day).getDay() === MONDAY ? [i] : [],
  );
  const stride = Math.ceil(mondays.length / MAX_LABELS_BETWEEN);
  const kept = new Set([0, last, ...mondays.filter((_, k) => k % stride === 0)]);
  return days.map((_, i) => kept.has(i));
}

export const itemCount = (n: number): string => `${n} ${n === 1 ? "item" : "items"}`;

// The first of the busiest days, when several tie.
function busiestDay(daily: readonly DayCount[]): DayCount | undefined {
  return daily.reduce<DayCount | undefined>((best, day) => (!best || day.count > best.count ? day : best), undefined);
}

export function chartCaption(daily: readonly DayCount[]): string {
  const total = daily.reduce((sum, { count }) => sum + count, 0);
  const busiest = busiestDay(daily);
  if (total === 0 || !busiest) return "No feedback in these dates";
  return `${itemCount(total)}, busiest day ${formatShortDay(busiest.day)} with ${busiest.count}`;
}
