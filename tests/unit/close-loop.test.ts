import { describe, expect, it } from "vitest";
import type { Classification, ItemLabels } from "@/server/classifier/types";
import { closeLoop } from "@/server/intake/close-loop";

const SCORE = 3;
const FOLLOWED = { caseNumber: 12, theme: "delivery" } as const;

const NO_MATCH: Classification = {
  theme: { value: "support", evidence: { kind: "default" } },
  sentiment: { value: "neutral", evidence: { kind: "default" } },
  urgency: { value: "low", evidence: { kind: "default" } },
};
const REFUND: Classification["theme"] = { value: "billing", evidence: { kind: "keywords", keywords: ["refund"] } };
const URGENCY_KEYWORDS: Classification["urgency"]["evidence"] = { kind: "keywords", keywords: ["urgently"] };

const SURVEY_NEGATIVE: ItemLabels["sentiment"] = { value: "negative", evidence: { kind: "survey_score", score: SCORE } };
const CASE_THEME: ItemLabels["theme"] = {
  value: FOLLOWED.theme,
  evidence: { kind: "case_theme", caseNumber: FOLLOWED.caseNumber },
};
const MEDIUM: ItemLabels["urgency"] = { value: "medium", evidence: { kind: "default" } };

describe("closeLoop", () => {
  it.each<[name: string, labels: Classification, expected: ItemLabels]>([
    [
      "a positive comment is still negative from the survey score",
      { ...NO_MATCH, sentiment: { value: "positive", evidence: { kind: "keywords", keywords: ["thanks"] } } },
      { theme: CASE_THEME, sentiment: SURVEY_NEGATIVE, urgency: MEDIUM },
    ],
    [
      "a theme keyword keeps its theme and evidence",
      { ...NO_MATCH, theme: REFUND },
      { theme: REFUND, sentiment: SURVEY_NEGATIVE, urgency: MEDIUM },
    ],
    [
      "no theme keyword takes the followed case's theme",
      NO_MATCH,
      { theme: CASE_THEME, sentiment: SURVEY_NEGATIVE, urgency: MEDIUM },
    ],
    [
      "an urgency keyword gives high with its keywords",
      { ...NO_MATCH, urgency: { value: "low", evidence: URGENCY_KEYWORDS } },
      { theme: CASE_THEME, sentiment: SURVEY_NEGATIVE, urgency: { value: "high", evidence: URGENCY_KEYWORDS } },
    ],
    [
      "an urgency read from a negative sentiment alone gives medium",
      {
        ...NO_MATCH,
        sentiment: { value: "negative", evidence: { kind: "keywords", keywords: ["awful"] } },
        urgency: { value: "medium", evidence: { kind: "default" } },
      },
      { theme: CASE_THEME, sentiment: SURVEY_NEGATIVE, urgency: MEDIUM },
    ],
  ])("labels a follow-up item: %s", (_name, labels, expected) => {
    expect(closeLoop(labels, SCORE, FOLLOWED)).toEqual(expected);
  });
});
