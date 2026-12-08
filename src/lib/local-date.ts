/** A calendar day in the server's time zone as YYYY-MM-DD, which sorts and compares as text up to year 9999. */
export type LocalDate = string;

function twoDigits(n: number): string {
  return String(n).padStart(2, "0");
}

function parts(day: LocalDate): [year: number, month: number, date: number] {
  const [year, month, date] = day.split("-").map(Number);
  return [year, month, date];
}

export function localDay(instant: Date): LocalDate {
  return `${instant.getFullYear()}-${twoDigits(instant.getMonth() + 1)}-${twoDigits(instant.getDate())}`;
}

export function startOfDay(day: LocalDate): Date {
  const [year, month, date] = parts(day);
  return new Date(year, month - 1, date);
}

// Moving the calendar date, not adding 24 hours, keeps a clock change from shifting the day.
export function addDays(day: LocalDate, n: number): LocalDate {
  const [year, month, date] = parts(day);
  return localDay(new Date(year, month - 1, date + n));
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function utcDay(day: LocalDate): number {
  const [year, month, date] = parts(day);
  return Date.UTC(year, month - 1, date);
}

// Counted in UTC, where every day is 24 hours, so a clock change between the dates cannot shift the count.
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return (utcDay(to) - utcDay(from)) / MS_PER_DAY;
}

export function today(now: Date = new Date()): LocalDate {
  return localDay(now);
}
