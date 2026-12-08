import type { Sentiment, Theme, Urgency } from "../../lib/domain";

export type Evidence =
  | { kind: "keywords"; keywords: string[] }
  | { kind: "rating"; rating: number }
  | { kind: "default" };

export type Labels = { theme: Theme; sentiment: Sentiment; urgency: Urgency };

export interface Classification {
  theme: { value: Theme; evidence: Evidence };
  sentiment: { value: Sentiment; evidence: Evidence };
  urgency: { value: Urgency; evidence: Evidence };
}

// Asynchronous so that a remote model can meet the same contract as the keyword classifier.
export interface Classifier {
  classify(input: { message: string; rating: number | null }): Promise<Classification>;
}
