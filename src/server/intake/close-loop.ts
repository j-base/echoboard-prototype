import type { Theme } from "@/lib/domain";
import type { Classification, ItemLabels } from "@/server/classifier/types";

/**
 * The labels of an item a low survey score opens. The score, not the comment's words, makes it negative; with no
 * theme keyword it takes the theme of the case the survey followed, and only an urgency keyword makes it high.
 */
export function closeLoop(
  labels: Classification,
  score: number,
  followed: { caseNumber: number; theme: Theme },
): ItemLabels {
  const themeMatched = labels.theme.evidence.kind !== "default";
  const urgencyMatched = labels.urgency.evidence.kind === "keywords";
  return {
    theme: themeMatched
      ? labels.theme
      : { value: followed.theme, evidence: { kind: "case_theme", caseNumber: followed.caseNumber } },
    sentiment: { value: "negative", evidence: { kind: "survey_score", score } },
    urgency: urgencyMatched
      ? { value: "high", evidence: labels.urgency.evidence }
      : { value: "medium", evidence: { kind: "default" } },
  };
}
