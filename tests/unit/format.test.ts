import { describe, expect, it } from "vitest";
import { formatEvidence, formatMessageStart, parseRouteNumber } from "@/lib/format";
import type { ItemEvidence } from "@/server/classifier/types";

describe("parseRouteNumber", () => {
  it.each([
    ["1", 1],
    ["999999999", 999999999],
  ])("reads %j as the number %i", (segment, n) => {
    expect(parseRouteNumber(segment)).toBe(n);
  });

  it.each(["0", "01", "-1", "1e3", "1.0", " 1", "abc", "1234567890"])(
    "gives null for %j, so its page is not found",
    (segment) => {
      expect(parseRouteNumber(segment)).toBeNull();
    },
  );
});

describe("formatEvidence", () => {
  it.each<[ItemEvidence, string]>([
    [{ kind: "keywords", keywords: ["charged"] }, 'from "charged"'],
    [{ kind: "keywords", keywords: ["parcel", "late"] }, 'from "parcel" and "late"'],
    [{ kind: "rating", rating: 1 }, "from the rating 1"],
    [{ kind: "default" }, "by default"],
    [{ kind: "survey_score", score: 3 }, "from the survey score 3"],
    [{ kind: "case_theme", caseNumber: 12 }, "from the theme of case C-12"],
  ])("words %j as %s", (evidence, phrase) => {
    expect(formatEvidence(evidence)).toBe(phrase);
  });
});

describe("formatMessageStart", () => {
  it("keeps 80 characters whole", () => {
    const eighty = "a".repeat(80);

    expect(formatMessageStart(eighty)).toBe(eighty);
  });

  it.each([
    ["an emoji", "😀"],
    ["a flag", "\u{1F1EC}\u{1F1E7}"],
    ["a joined family emoji", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}"],
    ["a letter with a separate accent mark", "e\u0301"],
  ])("cuts after 80 characters without splitting %s at the edge", (_name, character) => {
    const start = `${"a".repeat(79)}${character}`;

    expect(formatMessageStart(`${start}b`)).toBe(`${start}…`);
  });
});
