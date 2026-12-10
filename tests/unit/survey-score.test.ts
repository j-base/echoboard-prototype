import { describe, expect, it } from "vitest";
import type { AnswerRow, SurveyKind } from "@/lib/survey-domain";
import {
  averagePoints,
  categoryOf,
  cesOf,
  csatOf,
  formatCsat,
  formatNps,
  formatOneDecimal,
  formatPoints,
  npsCategory,
  npsOf,
  scoreOf,
} from "@/lib/survey-score";

type Figure = (scores: readonly number[]) => number | null;

const answer = (questionNumber: number, fields: Partial<AnswerRow>): AnswerRow => ({
  questionNumber,
  rating: null,
  optionNumber: null,
  text: null,
  ...fields,
});
const repeat = (score: number, times: number): number[] => Array<number>(times).fill(score);
const POINTS = new Map([
  [11, 15],
  [12, -5],
  [21, 0],
]);

describe("survey scores", () => {
  it.each([
    [0, "detractor"],
    [6, "detractor"],
    [7, "passive"],
    [8, "passive"],
    [9, "promoter"],
    [10, "promoter"],
  ])("puts a recommend score of %i in the %s category", (score, category) => {
    expect(npsCategory(score)).toBe(category);
  });

  it.each<[SurveyKind, number, ReturnType<typeof categoryOf>]>([
    ["recommend", 6, { label: "DETRACTOR", tone: "rose" }],
    ["recommend", 7, { label: "PASSIVE", tone: "slate" }],
    ["recommend", 9, { label: "PROMOTER", tone: "green" }],
    ["satisfaction", 2, { label: "Unsatisfied", tone: "rose" }],
    ["satisfaction", 3, { label: "Neutral", tone: "slate" }],
    ["ease", 4, { label: "Easy", tone: "green" }],
    ["custom", 15, null],
  ])("gives the %s score %i the category %j", (kind, score, category) => {
    expect(categoryOf(kind, score)).toEqual(category);
  });

  it.each<[string, SurveyKind, AnswerRow[], number]>([
    ["a stock survey's score is its rating", "recommend", [answer(1, { rating: 7 })], 7],
    [
      "a custom survey's score is the sum of its chosen options' points",
      "custom",
      [answer(1, { optionNumber: 11 }), answer(2, { optionNumber: 12 }), answer(3, { rating: 4 }), answer(4, { text: "Fine" })],
      10,
    ],
    [
      "a custom survey with no single-choice question scores 0",
      "custom",
      [answer(1, { rating: 4 }), answer(2, { text: "Fine" })],
      0,
    ],
  ])("%s", (_name, kind, answers, score) => {
    expect(scoreOf(kind, answers, POINTS)).toBe(score);
  });

  it.each<[string, SurveyKind, AnswerRow[], string]>([
    ["a stock survey's answers with no rating", "satisfaction", [answer(1, { text: "Fine" })], "no rating"],
    ["a chosen option with no points", "custom", [answer(1, { optionNumber: 99 })], "option 99 has no points"],
  ])("refuses to score %s", (_name, kind, answers, reason) => {
    expect(() => scoreOf(kind, answers, POINTS)).toThrow(reason);
  });
});

describe("survey figures", () => {
  it.each<[string, number, Figure, number[]]>([
    ["an NPS of 2 promoters and 1 detractor in 4", 25, npsOf, [9, 10, 3, 7]],
    ["a CSAT counting 4 and 5 only", 50, csatOf, [5, 4, 3, 2]],
    ["a CES to one decimal", 4.3, cesOf, [5, 4, 4]],
    ["average points to one decimal", 3.3, averagePoints, [15, -5, 0]],
  ])("gives %s as %s", (_name, expected, figure, scores) => {
    expect(figure(scores)).toBe(expected);
  });

  it.each<[string, Figure]>([
    ["npsOf", npsOf],
    ["csatOf", csatOf],
    ["cesOf", cesOf],
    ["averagePoints", averagePoints],
  ])("%s gives null, never 0, for no scores", (_name, figure) => {
    expect(figure([])).toBeNull();
  });

  it.each<[string, number, Figure, number[]]>([
    ["an NPS of -12.5", -13, npsOf, [9, 0, 0, ...repeat(7, 5)]],
    ["an NPS of +12.5", 13, npsOf, [9, 9, 0, ...repeat(7, 5)]],
    ["a CSAT of 62.5%", 63, csatOf, [...repeat(5, 5), ...repeat(1, 3)]],
    ["a CES of 77/20 (3.85)", 3.9, cesOf, [...repeat(4, 17), ...repeat(3, 3)]],
    ["average points of -2.25", -2.3, averagePoints, [-5, -5, 1, 0]],
    ["average points of 3/20 (0.15)", 0.2, averagePoints, [...repeat(1, 3), ...repeat(0, 17)]],
  ])("rounds %s half away from zero, to %s", (_name, expected, figure, scores) => {
    expect(figure(scores)).toBe(expected);
  });

  it.each<[string, number, string, (n: number) => string]>([
    ["formatNps", 33, "+33", formatNps],
    ["formatNps", 0, "0", formatNps],
    ["formatNps", -12, "-12", formatNps],
    ["formatCsat", 71, "71%", formatCsat],
    ["formatOneDecimal", 3.9, "3.9", formatOneDecimal],
    ["formatOneDecimal", 5, "5.0", formatOneDecimal],
    ["formatPoints", 15, "+15 points", formatPoints],
    ["formatPoints", -5, "-5 points", formatPoints],
  ])("%s shows %s as %j", (_name, n, shown, format) => {
    expect(format(n)).toBe(shown);
  });
});
