import { startOfDay, type LocalDate } from "@/lib/local-date";
import type { ItemEvidence } from "@/server/classifier/types";

// A plain positive whole number; nine digits at most keeps every accepted number inside a signed 32-bit integer.
const ROUTE_NUMBER = /^[1-9][0-9]{0,8}$/;
const MESSAGE_START_LENGTH = 80;

const ARRIVAL = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
const DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const SHORT_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const AND_LIST = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });
const CHARACTERS = new Intl.Segmenter("en-GB", { granularity: "grapheme" });

export const formatItemNumber = (n: number): string => `F-${n}`;
export const formatCaseNumber = (n: number): string => `C-${n}`;
export const formatResponseNumber = (n: number): string => `R-${n}`;
export const itemHref = (n: number): string => `/feedback/${n}`;
export const caseHref = (n: number): string => `/cases/${n}`;
export const formatOwner = (owner: string | null): string => owner ?? "Unassigned";

export function parseRouteNumber(segment: string): number | null {
  return ROUTE_NUMBER.test(segment) ? Number(segment) : null;
}

export const formatArrival = (at: Date): string => ARRIVAL.format(at);
export const formatDay = (day: LocalDate): string => DAY.format(startOfDay(day));
export const formatShortDay = (day: LocalDate): string => SHORT_DAY.format(startOfDay(day));
export const formatList = (items: readonly string[]): string => AND_LIST.format(items);

export function formatEvidence(evidence: ItemEvidence): string {
  switch (evidence.kind) {
    case "keywords":
      return `from ${formatList(evidence.keywords.map((keyword) => `"${keyword}"`))}`;
    case "rating":
      return `from the rating ${evidence.rating}`;
    case "default":
      return "by default";
    case "survey_score":
      return `from the survey score ${evidence.score}`;
    case "case_theme":
      return `from the theme of case ${formatCaseNumber(evidence.caseNumber)}`;
  }
}

// Counted in characters as a reader sees them, so the cut never splits an emoji, a flag or an accented letter.
export function formatMessageStart(message: string): string {
  const characters = Array.from(CHARACTERS.segment(message), ({ segment }) => segment);
  if (characters.length <= MESSAGE_START_LENGTH) return message;
  return `${characters.slice(0, MESSAGE_START_LENGTH).join("")}…`;
}
