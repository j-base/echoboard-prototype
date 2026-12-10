import { THEME_TIE_ORDER, type Sentiment, type Theme, type Urgency } from "@/lib/domain";
import {
  HIGH_URGENCY_KEYWORDS,
  SENTIMENT_KEYWORDS,
  THEME_KEYWORDS,
} from "@/server/classifier/keywords";
import type { Classification, Classifier, Evidence } from "@/server/classifier/types";

type Labelled<T> = { value: T; evidence: Evidence };

const DEFAULT_THEME: Theme = "support";
const NEGATIVE_RATINGS: ReadonlySet<number> = new Set([1, 2]);
const POSITIVE_RATINGS: ReadonlySet<number> = new Set([4, 5]);
const BY_DEFAULT: Evidence = { kind: "default" };

// Composing accents first, and keeping any mark left uncomposed, stops an accent splitting a word
// ("laté" is not "late").
function tokenize(message: string): string[] {
  return message
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .split(" ")
    .filter((token) => token !== "");
}

function occursAt(
  tokens: readonly string[],
  taken: readonly boolean[],
  words: readonly string[],
  start: number,
): boolean {
  return words.every((word, offset) => tokens[start + offset] === word && !taken[start + offset]);
}

function claimFirstPosition(tokens: readonly string[], taken: boolean[], words: readonly string[]): number {
  let first = -1;
  for (let start = 0; start + words.length <= tokens.length; start++) {
    if (!occursAt(tokens, taken, words, start)) continue;
    words.forEach((_, offset) => {
      taken[start + offset] = true;
    });
    if (first === -1) first = start;
  }
  return first;
}

/**
 * The distinct keywords of each list of one label found in the message, in order of first
 * appearance. Longer keywords go first and claim their words, so a phrase is never counted again
 * through a shorter keyword inside it.
 */
function matchLabel<K extends string>(
  tokens: readonly string[],
  lists: Readonly<Record<K, readonly string[]>>,
): Record<K, string[]> {
  const taken = tokens.map(() => false);
  const listNames = Object.keys(lists) as K[];
  const candidates = listNames
    .flatMap((list) => lists[list].map((keyword) => ({ list, keyword, words: keyword.split(" ") })))
    .sort((a, b) => b.words.length - a.words.length);
  const found: { list: K; keyword: string; position: number }[] = [];
  for (const { list, keyword, words } of candidates) {
    const position = claimFirstPosition(tokens, taken, words);
    if (position !== -1) found.push({ list, keyword, position });
  }
  found.sort((a, b) => a.position - b.position);
  const keywordsOf = (list: K) => found.filter((match) => match.list === list).map((match) => match.keyword);
  return Object.fromEntries(listNames.map((list) => [list, keywordsOf(list)])) as Record<K, string[]>;
}

function keywordEvidence(keywords: string[]): Evidence {
  return { kind: "keywords", keywords };
}

function pickTheme(matches: Record<Theme, string[]>): Labelled<Theme> {
  let best: Theme | null = null;
  for (const theme of THEME_TIE_ORDER) {
    if (matches[theme].length > (best === null ? 0 : matches[best].length)) best = theme;
  }
  if (best === null) return { value: DEFAULT_THEME, evidence: BY_DEFAULT };
  return { value: best, evidence: keywordEvidence(matches[best]) };
}

// A low rating outweighs any words; a high one speaks only when no sentiment word does.
function pickSentiment(
  matches: Record<"positive" | "negative", string[]>,
  rating: number | null,
): Labelled<Sentiment> {
  const { positive, negative } = matches;
  if (rating !== null && NEGATIVE_RATINGS.has(rating)) {
    return { value: "negative", evidence: { kind: "rating", rating } };
  }
  if (rating !== null && POSITIVE_RATINGS.has(rating) && positive.length === 0 && negative.length === 0) {
    return { value: "positive", evidence: { kind: "rating", rating } };
  }
  if (positive.length > negative.length) return { value: "positive", evidence: keywordEvidence(positive) };
  if (negative.length > positive.length) return { value: "negative", evidence: keywordEvidence(negative) };
  return { value: "neutral", evidence: BY_DEFAULT };
}

function pickUrgency(highMatches: string[], sentiment: Sentiment): Labelled<Urgency> {
  if (highMatches.length > 0) return { value: "high", evidence: keywordEvidence(highMatches) };
  return { value: sentiment === "negative" ? "medium" : "low", evidence: BY_DEFAULT };
}

export class KeywordClassifier implements Classifier {
  async classify(input: { message: string; rating: number | null }): Promise<Classification> {
    const tokens = tokenize(input.message);
    const theme = pickTheme(matchLabel(tokens, THEME_KEYWORDS));
    const sentiment = pickSentiment(matchLabel(tokens, SENTIMENT_KEYWORDS), input.rating);
    const urgency = pickUrgency(matchLabel(tokens, { high: HIGH_URGENCY_KEYWORDS }).high, sentiment.value);
    return { theme, sentiment, urgency };
  }
}
