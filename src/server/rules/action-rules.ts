import type { Action, Sentiment, Theme, Urgency } from "../../lib/domain";
import type { Labels } from "../classifier/types";

type ActionRule = {
  rule: number;
  sentiment: Sentiment | "any";
  urgency: Urgency | "any";
  theme: Theme | "any";
  action: Action;
  reason: string;
};

// The first row an item's labels match decides its action, so the order of the rows matters.
export const ACTION_RULES = [
  {
    rule: 1,
    sentiment: "negative",
    urgency: "high",
    theme: "billing",
    action: "escalate",
    reason: "Negative billing feedback with high urgency goes to a supervisor.",
  },
  {
    rule: 2,
    sentiment: "negative",
    urgency: "high",
    theme: "any",
    action: "open_case",
    reason: "Negative feedback with high urgency needs a case.",
  },
  {
    rule: 3,
    sentiment: "negative",
    urgency: "any",
    theme: "any",
    action: "open_case",
    reason: "Negative feedback needs a case so someone follows it up.",
  },
  {
    rule: 4,
    sentiment: "neutral",
    urgency: "high",
    theme: "any",
    action: "open_case",
    reason: "Urgent feedback needs a case even when it is not a complaint.",
  },
  {
    rule: 5,
    sentiment: "positive",
    urgency: "any",
    theme: "any",
    action: "thank_you",
    reason: "Positive feedback gets a thank-you.",
  },
  {
    rule: 6,
    sentiment: "any",
    urgency: "any",
    theme: "any",
    action: "no_action",
    reason: "No rule called for an action, so the feedback is only counted.",
  },
] as const satisfies readonly ActionRule[];

export const OPENS_CASE: ReadonlySet<Action> = new Set<Action>(["open_case", "escalate"]);

export function decideAction(labels: Labels): { action: Action; rule: number; reason: string } {
  const hit = ACTION_RULES.find(
    (r) =>
      (r.sentiment === "any" || r.sentiment === labels.sentiment) &&
      (r.urgency === "any" || r.urgency === labels.urgency) &&
      (r.theme === "any" || r.theme === labels.theme),
  );
  // Unreachable while the last rule matches every label set; losing it fails loudly, never with no action.
  if (!hit) throw new Error("no action rule matched");
  return { action: hit.action, rule: hit.rule, reason: hit.reason };
}
