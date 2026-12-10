import {
  NPS_CATEGORY_LABELS,
  SCALE_WORDS,
  type AnswerRow,
  type NpsCategory,
  type SurveyKind,
} from "@/lib/survey-domain";

export type CategoryTone = "green" | "slate" | "rose";

const HIGHEST_DETRACTOR = 6;
const HIGHEST_PASSIVE = 8;
// On a 1 to 5 scale, 1 and 2 read as unhappy, 3 as neither and 4 and 5 as happy, which CSAT counts.
const HIGHEST_UNHAPPY = 2;
const LOWEST_HAPPY = 4;
const PERCENT = 100;

const NPS_TONES: Readonly<Record<NpsCategory, CategoryTone>> = {
  detractor: "rose",
  passive: "slate",
  promoter: "green",
};

/**
 * numerator / denominator rounded to `decimals` places, halves away from zero, where Math.round takes -12.5 to -12.
 * The scale goes on the integer numerator before the one division, so a true half such as 770 / 20 is exactly 38.5.
 */
export function roundHalfAway(numerator: number, denominator: number, decimals: 0 | 1): number {
  const scale = 10 ** decimals;
  const q = (numerator * scale) / denominator;
  return (Math.sign(q) * Math.floor(Math.abs(q) + 0.5)) / scale;
}

function ratingOf(answers: readonly AnswerRow[]): number {
  const rating = answers.find((a) => a.rating !== null)?.rating ?? null;
  if (rating === null) throw new Error("a stock survey's answers hold no rating");
  return rating;
}

function pointsOf(optionNumber: number, pointsByOption: ReadonlyMap<number, number>): number {
  const points = pointsByOption.get(optionNumber);
  if (points === undefined) throw new Error(`option ${optionNumber} has no points`);
  return points;
}

/** A stock survey's score is its one rating; a custom survey's is the sum of its chosen options' points. */
export function scoreOf(
  kind: SurveyKind,
  answers: readonly AnswerRow[],
  pointsByOption: ReadonlyMap<number, number>,
): number {
  if (kind !== "custom") return ratingOf(answers);
  return answers.reduce(
    (sum, a) => (a.optionNumber === null ? sum : sum + pointsOf(a.optionNumber, pointsByOption)),
    0,
  );
}

export function npsCategory(score: number): NpsCategory {
  if (score <= HIGHEST_DETRACTOR) return "detractor";
  return score <= HIGHEST_PASSIVE ? "passive" : "promoter";
}

function scaleTone(score: number): CategoryTone {
  if (score <= HIGHEST_UNHAPPY) return "rose";
  return score < LOWEST_HAPPY ? "slate" : "green";
}

/** The badge a score shows; a custom survey's has none, as its points show instead. */
export function categoryOf(kind: SurveyKind, score: number): { label: string; tone: CategoryTone } | null {
  if (kind === "custom") return null;
  if (kind === "recommend") {
    const category = npsCategory(score);
    return { label: NPS_CATEGORY_LABELS[category], tone: NPS_TONES[category] };
  }
  return { label: SCALE_WORDS[kind][score - 1], tone: scaleTone(score) };
}

const count = (scores: readonly number[], keep: (score: number) => boolean): number =>
  scores.filter(keep).length;

export function npsOf(scores: readonly number[]): number | null {
  if (scores.length === 0) return null;
  const promoters = count(scores, (s) => npsCategory(s) === "promoter");
  const detractors = count(scores, (s) => npsCategory(s) === "detractor");
  return roundHalfAway(PERCENT * (promoters - detractors), scores.length, 0);
}

export function csatOf(scores: readonly number[]): number | null {
  if (scores.length === 0) return null;
  return roundHalfAway(PERCENT * count(scores, (s) => s >= LOWEST_HAPPY), scores.length, 0);
}

function meanToOneDecimal(scores: readonly number[]): number | null {
  if (scores.length === 0) return null;
  return roundHalfAway(
    scores.reduce((sum, s) => sum + s, 0),
    scores.length,
    1,
  );
}

export function cesOf(scores: readonly number[]): number | null {
  return meanToOneDecimal(scores);
}

export function averagePoints(scores: readonly number[]): number | null {
  return meanToOneDecimal(scores);
}

const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

export const formatNps = (n: number): string => signed(n);
export const formatCsat = (n: number): string => `${n}%`;
export const formatOneDecimal = (n: number): string => n.toFixed(1);
export const formatPoints = (n: number): string => `${signed(n)} points`;
