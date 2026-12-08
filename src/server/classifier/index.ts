import { KeywordClassifier } from "@/server/classifier/keyword-classifier";
import type { Classifier } from "@/server/classifier/types";

/**
 * The one place a classifier is built. A language-model classifier replaces the line below,
 * meeting the same contract.
 */
export function getClassifier(): Classifier {
  return new KeywordClassifier();
}
