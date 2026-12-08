import { describe, expect, it } from "vitest";
import { SENTIMENTS, THEMES, URGENCIES, type Action } from "@/lib/domain";
import type { Labels } from "@/server/classifier/types";
import { decideAction } from "@/server/rules/action-rules";

const REASONS: Readonly<Record<number, string>> = {
  1: "Negative billing feedback with high urgency goes to a supervisor.",
  2: "Negative feedback with high urgency needs a case.",
  3: "Negative feedback needs a case so someone follows it up.",
  4: "Urgent feedback needs a case even when it is not a complaint.",
  5: "Positive feedback gets a thank-you.",
  6: "No rule called for an action, so the feedback is only counted.",
};

function expectedRule({ theme, sentiment, urgency }: Labels): [rule: number, action: Action] {
  if (sentiment === "negative" && urgency === "high" && theme === "billing") return [1, "escalate"];
  if (sentiment === "negative" && urgency === "high") return [2, "open_case"];
  if (sentiment === "negative") return [3, "open_case"];
  if (sentiment === "neutral" && urgency === "high") return [4, "open_case"];
  if (sentiment === "positive") return [5, "thank_you"];
  return [6, "no_action"];
}

const labelSets: Labels[] = THEMES.flatMap((theme) =>
  SENTIMENTS.flatMap((sentiment) => URGENCIES.map((urgency) => ({ theme, sentiment, urgency }))),
);

describe("decideAction", () => {
  it.each(labelSets)("gives $sentiment, $urgency, $theme the first rule it matches", (labels) => {
    const [rule, action] = expectedRule(labels);

    expect(decideAction(labels)).toEqual({ action, rule, reason: REASONS[rule] });
  });
});
