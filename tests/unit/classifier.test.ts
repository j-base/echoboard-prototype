import { describe, expect, it } from "vitest";
import type { Sentiment, Theme, Urgency } from "@/lib/domain";
import { KeywordClassifier } from "@/server/classifier/keyword-classifier";
import type { Classification, Evidence } from "@/server/classifier/types";

type Row = [message: string, rating: number | null, expected: Classification];

const words = (...keywords: string[]): Evidence => ({ kind: "keywords", keywords });
const rated = (rating: number): Evidence => ({ kind: "rating", rating });
const byDefault: Evidence = { kind: "default" };

function labelled(
  theme: [Theme, Evidence],
  sentiment: [Sentiment, Evidence],
  urgency: [Urgency, Evidence],
): Classification {
  return {
    theme: { value: theme[0], evidence: theme[1] },
    sentiment: { value: sentiment[0], evidence: sentiment[1] },
    urgency: { value: urgency[0], evidence: urgency[1] },
  };
}

const classify = (message: string, rating: number | null) =>
  new KeywordClassifier().classify({ message, rating });

describe("KeywordClassifier", () => {
  it.each<Row>([
    [
      "I was charged twice for my order and need it fixed urgently",
      1,
      labelled(["billing", words("charged")], ["negative", rated(1)], ["high", words("urgently")]),
    ],
    [
      "My order arrived early. Thank you!",
      null,
      labelled(["delivery", words("arrived")], ["positive", words("thank you")], ["low", byDefault]),
    ],
    [
      "Just saying hello.",
      null,
      labelled(["support", byDefault], ["neutral", byDefault], ["low", byDefault]),
    ],
    [
      "Lovely sofa, shame about the price.",
      2,
      labelled(["billing", words("price")], ["negative", rated(2)], ["medium", byDefault]),
    ],
    [
      "Delivered on Tuesday.",
      5,
      labelled(["delivery", words("delivered")], ["positive", rated(5)], ["low", byDefault]),
    ],
    [
      "My parcel is late and I am furious. I need it urgently.",
      null,
      labelled(
        ["delivery", words("parcel", "late")],
        ["negative", words("furious")],
        ["high", words("urgently")],
      ),
    ],
    [
      "I need to change my delivery address urgently.",
      null,
      labelled(["delivery", words("delivery")], ["neutral", byDefault], ["high", words("urgently")]),
    ],
    [
      "The chocolate tin arrived with the wrong price.",
      null,
      labelled(["billing", words("price")], ["negative", words("wrong")], ["medium", byDefault]),
    ],
    [
      "The website was no help.",
      null,
      labelled(["website", words("website")], ["neutral", byDefault], ["low", byDefault]),
    ],
  ])("labels the example %j rated %s", async (message, rating, expected) => {
    expect(await classify(message, rating)).toEqual(expected);
  });

  it.each<Row>([
    [
      "A chocolate cake, nothing more.",
      null,
      labelled(["support", byDefault], ["neutral", byDefault], ["low", byDefault]),
    ],
    ["LATE!", null, labelled(["delivery", words("late")], ["neutral", byDefault], ["low", byDefault])],
    [
      "Late\u0301 again.",
      null,
      labelled(["support", byDefault], ["neutral", byDefault], ["low", byDefault]),
    ],
    [
      "Late\u0331 again.",
      null,
      labelled(["support", byDefault], ["neutral", byDefault], ["low", byDefault]),
    ],
    [
      "A big thank-you.",
      null,
      labelled(["support", byDefault], ["positive", words("thank you")], ["low", byDefault]),
    ],
    [
      "Late, late, late. Refund the invoice.",
      null,
      labelled(["billing", words("refund", "invoice")], ["neutral", byDefault], ["low", byDefault]),
    ],
    [
      "A reply from customer service was no help.",
      null,
      labelled(
        ["support", words("reply", "customer service", "help")],
        ["neutral", byDefault],
        ["low", byDefault],
      ),
    ],
  ])("matches whole words once each, in message order: %j", async (message, rating, expected) => {
    expect(await classify(message, rating)).toEqual(expected);
  });

  it.each<Row>([
    [
      "Thanks, lovely and great.",
      1,
      labelled(["support", byDefault], ["negative", rated(1)], ["medium", byDefault]),
    ],
    [
      "Thanks, lovely and great.",
      2,
      labelled(["support", byDefault], ["negative", rated(2)], ["medium", byDefault]),
    ],
    [
      "Delivered on Tuesday.",
      4,
      labelled(["delivery", words("delivered")], ["positive", rated(4)], ["low", byDefault]),
    ],
    [
      "Thanks for the quick reply.",
      4,
      labelled(["support", words("reply")], ["positive", words("thanks")], ["low", byDefault]),
    ],
    [
      "Thanks, but the colour is wrong.",
      5,
      labelled(["support", byDefault], ["neutral", byDefault], ["low", byDefault]),
    ],
    [
      "Terrible.",
      5,
      labelled(["support", byDefault], ["negative", words("terrible")], ["medium", byDefault]),
    ],
    [
      "Just saying hello.",
      3,
      labelled(["support", byDefault], ["neutral", byDefault], ["low", byDefault]),
    ],
    [
      "Thanks for the quick reply.",
      3,
      labelled(["support", words("reply")], ["positive", words("thanks")], ["low", byDefault]),
    ],
  ])("lets the rating of %j, rated %s, decide only as allowed", async (message, rating, expected) => {
    expect(await classify(message, rating)).toEqual(expected);
  });
});
