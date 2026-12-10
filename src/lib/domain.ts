export const THEMES = ["billing", "delivery", "product_quality", "support", "website"] as const;
export type Theme = (typeof THEMES)[number];

// A tie between theme keyword counts goes to the earliest here, an order apart from THEMES.
export const THEME_TIE_ORDER = [
  "billing",
  "delivery",
  "product_quality",
  "website",
  "support",
] as const satisfies readonly Theme[];

// Fails to compile when the tie order leaves out a theme, which the classifier could then never pick.
type AssertNever<T extends never> = T;
export type ThemesMissingFromTieOrder = AssertNever<Exclude<Theme, (typeof THEME_TIE_ORDER)[number]>>;

export const SENTIMENTS = ["positive", "neutral", "negative"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const URGENCIES = ["low", "medium", "high"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const ACTIONS = ["open_case", "escalate", "thank_you", "no_action"] as const;
export type Action = (typeof ACTIONS)[number];

export const CASE_STATUSES = ["new", "in_progress", "resolved"] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const CHANNELS = ["web", "email", "phone", "chat"] as const;
export type Channel = (typeof CHANNELS)[number];

export const LOWEST_RATING = 1;
export const HIGHEST_RATING = 5;
export const MAX_MESSAGE_LENGTH = 2000;

export const STAFF = ["Maya Chen", "Ravi Menon", "Claire Dubois", "Jonas Berg"] as const;
export type StaffName = (typeof STAFF)[number];

export const THEME_LABELS: Readonly<Record<Theme, string>> = {
  billing: "Billing",
  delivery: "Delivery",
  product_quality: "Product quality",
  support: "Support",
  website: "Website",
};

export const SENTIMENT_LABELS: Readonly<Record<Sentiment, string>> = {
  positive: "Positive",
  neutral: "Neutral",
  negative: "Negative",
};

export const URGENCY_LABELS: Readonly<Record<Urgency, string>> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const ACTION_LABELS: Readonly<Record<Action, string>> = {
  open_case: "Open a case",
  escalate: "Escalate to a supervisor",
  thank_you: "Send a thank-you",
  no_action: "No action",
};

export const CASE_STATUS_LABELS: Readonly<Record<CaseStatus, string>> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
};

export const CHANNEL_LABELS: Readonly<Record<Channel, string>> = {
  web: "Web",
  email: "Email",
  phone: "Phone",
  chat: "Chat",
};
