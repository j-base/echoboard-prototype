/** A calendar day in the server's time zone, written YYYY-MM-DD so it sorts and compares as text. */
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

export function today(now: Date = new Date()): LocalDate {
  return localDay(now);
}
