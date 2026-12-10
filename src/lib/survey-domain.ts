export const SURVEY_KINDS = ["recommend", "satisfaction", "ease", "custom"] as const;
export type SurveyKind = (typeof SURVEY_KINDS)[number];

// The three surveys every data file starts with; only their question wording can change.
export const STOCK_KINDS = ["recommend", "satisfaction", "ease"] as const satisfies readonly SurveyKind[];
export type StockKind = (typeof STOCK_KINDS)[number];

export const SURVEY_KIND_LABELS: Readonly<Record<SurveyKind, string>> = {
  recommend: "Recommend",
  satisfaction: "Satisfaction",
  ease: "Ease",
  custom: "Custom",
};

// How a follow-up item's message names the score it came from.
export const STOCK_NOUNS: Readonly<Record<StockKind, string>> = {
  recommend: "recommend",
  satisfaction: "satisfaction",
  ease: "ease",
};

export const ANSWER_TYPES = ["scale_0_10", "scale_1_5", "single_choice", "short_answer", "long_answer"] as const;
export type AnswerType = (typeof ANSWER_TYPES)[number];

export const ANSWER_TYPE_LABELS: Readonly<Record<AnswerType, string>> = {
  scale_0_10: "Rating scale 0 to 10",
  scale_1_5: "Rating scale 1 to 5",
  single_choice: "Single choice",
  short_answer: "Short answer",
  long_answer: "Long answer",
};

// One word per point of the 1 to 5 scale, lowest first.
export const SCALE_WORDS = {
  satisfaction: ["Very unsatisfied", "Unsatisfied", "Neutral", "Satisfied", "Very satisfied"],
  ease: ["Very difficult", "Difficult", "Neither", "Easy", "Very easy"],
} as const;

// Under 0 and 10 of the recommend survey's scale; a custom survey's rating scale has none.
export const RECOMMEND_END_LABELS = ["Not at all likely", "Extremely likely"] as const;

export const NPS_CATEGORIES = ["detractor", "passive", "promoter"] as const;
export type NpsCategory = (typeof NPS_CATEGORIES)[number];

export const NPS_CATEGORY_LABELS: Readonly<Record<NpsCategory, string>> = {
  detractor: "DETRACTOR",
  passive: "PASSIVE",
  promoter: "PROMOTER",
};

// A score at or under a survey's low score opens a follow-up item; each low score stays on its own scale.
export const LOW_SCORE_RANGES = {
  recommend: { low: 0, high: 10 },
  satisfaction: { low: 1, high: 5 },
  ease: { low: 1, high: 5 },
} as const satisfies Readonly<Record<StockKind, { low: number; high: number }>>;

export const LOW_SCORE_DEFAULTS = {
  recommend: 6,
  satisfaction: 2,
  ease: 2,
} as const satisfies Readonly<Record<StockKind, number>>;

// What the survey editor accepts; the points range is also a CHECK on the survey_options table.
export const MAX_SURVEY_NAME_LENGTH = 100;
export const MAX_QUESTIONS = 20;
export const MAX_QUESTION_TEXT_LENGTH = 300;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;
export const MIN_POINTS = -100;
export const MAX_POINTS = 100;

// A comment is capped by MAX_MESSAGE_LENGTH, as a feedback message is.
export const MAX_SHORT_ANSWER_LENGTH = 300;
export const MAX_LONG_ANSWER_LENGTH = 2000;

/** A question as the customer sees it: an option's points are left out. */
export type PublicQuestion = {
  number: number;
  text: string;
  answerType: AnswerType;
  kind: SurveyKind;
  options: { number: number; text: string }[];
};

/** One answer as it is stored: a rating, a chosen option or a text, the others null. */
export type AnswerRow = {
  questionNumber: number;
  rating: number | null;
  optionNumber: number | null;
  text: string | null;
};
