import type { Sentiment, Theme } from "@/lib/domain";

export const THEME_KEYWORDS = {
  billing: ["charged", "overcharged", "refund", "price", "invoice", "payment", "paid"],
  delivery: ["delivery", "delivered", "arrived", "late", "parcel", "courier", "tracking"],
  product_quality: [
    "broken",
    "faulty",
    "damaged",
    "cracked",
    "defective",
    "quality",
    "stopped working",
  ],
  website: ["website", "site", "checkout", "basket", "login", "password", "page"],
  support: ["support", "help", "helpline", "customer service", "reply", "staff", "contact"],
} as const satisfies Record<Theme, readonly string[]>;

export const SENTIMENT_KEYWORDS = {
  positive: ["thank you", "thanks", "lovely", "great", "love", "excellent", "happy"],
  negative: [
    "disappointed",
    "terrible",
    "awful",
    "furious",
    "angry",
    "unhappy",
    "poor",
    "wrong",
  ],
} as const satisfies Record<Exclude<Sentiment, "neutral">, readonly string[]>;

export const HIGH_URGENCY_KEYWORDS = [
  "urgent",
  "urgently",
  "immediately",
  "asap",
  "as soon as possible",
  "right away",
  "emergency",
] as const;
