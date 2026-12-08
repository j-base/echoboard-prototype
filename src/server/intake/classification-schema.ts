import { z } from "zod";
import { HIGHEST_RATING, LOWEST_RATING, SENTIMENTS, THEMES, URGENCIES } from "@/lib/domain";

const MAX_EVIDENCE_KEYWORDS = 20;
const MAX_KEYWORD_LENGTH = 100;

const evidenceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("keywords"),
    keywords: z.array(z.string().min(1).max(MAX_KEYWORD_LENGTH)).min(1).max(MAX_EVIDENCE_KEYWORDS),
  }),
  z.object({ kind: z.literal("rating"), rating: z.int().min(LOWEST_RATING).max(HIGHEST_RATING) }),
  z.object({ kind: z.literal("default") }),
]);

const labelSchema = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.object({ value: z.enum(values), evidence: evidenceSchema });

/** A classifier's answer as intake accepts it, whatever the classifier's type promises. */
export const classificationSchema = z.object({
  theme: labelSchema(THEMES),
  sentiment: labelSchema(SENTIMENTS),
  urgency: labelSchema(URGENCIES),
});
