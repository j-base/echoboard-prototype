import type { Sentiment, Theme, Urgency } from "../../lib/domain";

export type Evidence =
  | { kind: "keywords"; keywords: string[] }
  | { kind: "rating"; rating: number }
  | { kind: "default" };

/** Evidence intake adds after the classifier answers, for an item a survey answer opens; no classifier returns it. */
export type SurveyEvidence =
  | { kind: "survey_score"; score: number }
  | { kind: "case_theme"; caseNumber: number };
export type ItemEvidence = Evidence | SurveyEvidence;

/** Labels as an item stores them. A Classification is one. */
export interface ItemLabels {
  theme: { value: Theme; evidence: ItemEvidence };
  sentiment: { value: Sentiment; evidence: ItemEvidence };
  urgency: { value: Urgency; evidence: ItemEvidence };
}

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
