import { afterEach, describe, expect, it, vi } from "vitest";
import { CHANNELS, STAFF, THEMES, type Theme } from "@/lib/domain";
import { addDays, localDay, today } from "@/lib/local-date";
import { getClassifier } from "@/server/classifier";
import type { Classifier, ItemEvidence } from "@/server/classifier/types";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems } from "@/server/db/schema";
import { OPENS_CASE } from "@/server/rules/action-rules";
import { loadSeed, SEED_ITEMS, type SeedItem } from "@/server/seed/seed-items";
import { createTestDb } from "./helpers";

vi.mock("@/server/classifier", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/classifier")>();
  return { getClassifier: vi.fn(real.getClassifier) };
});

afterEach(() => {
  vi.mocked(getClassifier).mockReset();
});

const SEED_SIZE = 50;
const OLDEST_DAYS_AGO = 42;
const RATINGS = [1, 2, 3, 4, 5] as const;
// Uneven on purpose: equal counts would draw a theme chart of identical bars, which reads as made up.
const THEME_COUNTS: Record<Theme, number> = {
  delivery: 14,
  product_quality: 12,
  billing: 10,
  support: 8,
  website: 6,
};

const count = (test: (item: SeedItem) => boolean) => SEED_ITEMS.filter(test).length;
const opensCase = (item: SeedItem) => OPENS_CASE.has(item.expect.action);
const arrivesAfter = (item: SeedItem, before: SeedItem) =>
  item.daysAgo < before.daysAgo || (item.daysAgo === before.daysAgo && item.time > before.time);

const exactly = (n: number): [number, number] => [n, n];
const atLeast = (n: number): [number, number] => [n, Number.POSITIVE_INFINITY];

type Target = [target: string, actual: number, range: [number, number]];

describe("seed items", () => {
  it("lists 50 entries in seq order, from 42 days ago to yesterday, each arriving after the last", () => {
    expect(SEED_ITEMS.map((item) => item.seq)).toEqual(Array.from({ length: SEED_SIZE }, (_, i) => i + 1));
    expect([SEED_ITEMS[0]?.daysAgo, SEED_ITEMS.at(-1)?.daysAgo]).toEqual([OLDEST_DAYS_AGO, 1]);
    const outOfOrder = SEED_ITEMS.filter((item, i) => i > 0 && !arrivesAfter(item, SEED_ITEMS[i - 1]));
    expect(outOfOrder.map((item) => item.seq)).toEqual([]);
  });

  it.each<Target>([
    ["escalate", count((i) => i.expect.action === "escalate"), exactly(4)],
    ["open a case", count((i) => i.expect.action === "open_case"), exactly(22)],
    ["thank-you", count((i) => i.expect.action === "thank_you"), exactly(16)],
    ["no action", count((i) => i.expect.action === "no_action"), exactly(8)],
    ["negative", count((i) => i.expect.sentiment === "negative"), exactly(22)],
    ["neutral", count((i) => i.expect.sentiment === "neutral"), exactly(12)],
    ["positive", count((i) => i.expect.sentiment === "positive"), exactly(16)],
    ["high urgency", count((i) => i.expect.urgency === "high"), exactly(12)],
    ["high and escalated", count((i) => i.expect.urgency === "high" && i.expect.action === "escalate"), exactly(4)],
    [
      "high, negative and not escalated",
      count((i) => i.expect.urgency === "high" && i.expect.sentiment === "negative" && i.expect.action !== "escalate"),
      exactly(4),
    ],
    ["high and neutral", count((i) => i.expect.urgency === "high" && i.expect.sentiment === "neutral"), exactly(4)],
    ["medium urgency", count((i) => i.expect.urgency === "medium"), exactly(14)],
    ["low urgency", count((i) => i.expect.urgency === "low"), exactly(24)],
    ["cases", count(opensCase), exactly(26)],
    ["new unowned cases", count((i) => opensCase(i) && i.caseState === undefined), exactly(8)],
    ["cases in progress", count((i) => opensCase(i) && i.caseState?.status === "in_progress"), exactly(8)],
    ["resolved cases", count((i) => opensCase(i) && i.caseState?.status === "resolved"), exactly(10)],
    ["case states on items that open no case", count((i) => !opensCase(i) && i.caseState !== undefined), exactly(0)],
    ...STAFF.map((owner): Target => [
      `cases owned by ${owner}`,
      count((i) => i.caseState?.owner === owner),
      atLeast(2),
    ]),
    ...THEMES.map((theme): Target => [
      `theme ${theme}`,
      count((i) => i.expect.theme === theme),
      exactly(THEME_COUNTS[theme]),
    ]),
    ["entries in the last 6 days", count((i) => i.daysAgo <= 6), [6, 9]],
    ["days with no entry", OLDEST_DAYS_AGO - new Set(SEED_ITEMS.map((i) => i.daysAgo)).size, atLeast(1)],
    ...RATINGS.map((rating): Target => [
      `rating ${rating}`,
      count((i) => i.rating === rating),
      atLeast(3),
    ]),
    ...CHANNELS.map((channel): Target => [
      `channel ${channel}`,
      count((i) => i.channel === channel),
      atLeast(3),
    ]),
    ["unrated, about 20", count((i) => i.rating === null), [18, 22]],
  ])("meets the target for %s", (_target, actual, [min, max]) => {
    expect(actual).toBeGreaterThanOrEqual(min);
    expect(actual).toBeLessThanOrEqual(max);
  });
});

const START = new Date(2026, 11, 7, 9, 0);
const DAYS_LATER = 10;

type Item = typeof feedbackItems.$inferSelect;

async function seeded(now: Date): Promise<Db> {
  const db = createTestDb();
  await loadSeed(db, now);
  return db;
}

const itemsOf = (db: Db) => db.select().from(feedbackItems).orderBy(feedbackItems.number).all();
const casesOf = (db: Db) =>
  db
    .select({ itemNumber: cases.itemNumber, status: cases.status, owner: cases.owner })
    .from(cases)
    .orderBy(cases.itemNumber)
    .all();
const clockTime = (d: Date) => d.toTimeString().slice(0, "HH:MM".length);

// Positive with low urgency, which the action rules answer with a thank-you, never a case.
const OPENS_NO_CASE: Classifier = {
  classify: async () => ({
    theme: { value: "support", evidence: { kind: "default" } },
    sentiment: { value: "positive", evidence: { kind: "default" } },
    urgency: { value: "low", evidence: { kind: "default" } },
  }),
};

describe("loadSeed", () => {
  it("loads every entry dated back from the start, with its labels and case state", async () => {
    const db = await seeded(START);
    const items = itemsOf(db);

    expect(
      items.map((i) => ({
        number: i.number,
        message: i.message,
        day: localDay(i.arrivedAt),
        time: clockTime(i.arrivedAt),
        theme: i.theme,
        sentiment: i.sentiment,
        urgency: i.urgency,
        action: i.action,
      })),
    ).toEqual(
      SEED_ITEMS.map((s) => ({
        number: s.seq,
        message: s.message,
        day: addDays(today(START), -s.daysAgo),
        time: s.time,
        ...s.expect,
      })),
    );
    const days = items.map((i) => localDay(i.arrivedAt));
    expect([days[0], days.at(-1)]).toEqual(["2026-10-26", "2026-12-06"]);
    const sentimentFrom = (test: (e: ItemEvidence) => boolean) => items.some((i) => test(i.sentimentEvidence));
    expect({
      ratingOf1Or2: sentimentFrom((e) => e.kind === "rating" && e.rating <= 2),
      ratingOf4Or5: sentimentFrom((e) => e.kind === "rating" && e.rating >= 4),
      byDefault: sentimentFrom((e) => e.kind === "default"),
      supportByDefault: items.some((i) => i.theme === "support" && i.themeEvidence.kind === "default"),
    }).toEqual({ ratingOf1Or2: true, ratingOf4Or5: true, byDefault: true, supportByDefault: true });
    expect(casesOf(db)).toEqual(
      SEED_ITEMS.filter(opensCase).map((s) => ({
        itemNumber: s.seq,
        status: s.caseState?.status ?? "new",
        owner: s.caseState?.owner ?? null,
      })),
    );
  });

  it("loads every entry under a classifier that opens no case, moving no case", async () => {
    vi.mocked(getClassifier).mockReturnValue(OPENS_NO_CASE);
    expect(count((i) => i.caseState !== undefined)).toBeGreaterThan(0);

    const db = await seeded(START);
    expect(itemsOf(db).map((i) => i.action)).toEqual(Array(SEED_SIZE).fill("thank_you"));
    expect(casesOf(db)).toEqual([]);
  });

  it("loads the same seed 10 days later across a clock change, arriving 10 calendar days on", async () => {
    const first = new Date(2026, 9, 28, 9, 0);
    const later = new Date(2026, 9, 28 + DAYS_LATER, 9, 0);
    expect(first.getTimezoneOffset()).not.toBe(later.getTimezoneOffset());

    const [firstDb, laterDb] = [await seeded(first), await seeded(later)];
    const [before, after] = [itemsOf(firstDb), itemsOf(laterDb)];

    const offset = (i: Item) => i.arrivedAt.getTimezoneOffset();
    expect(before.filter((b, n) => offset(b) !== offset(after[n])).length).toBeGreaterThan(0);
    const withoutArrival = (rows: Item[]) => rows.map((i) => ({ ...i, arrivedAt: null }));
    expect(withoutArrival(after)).toEqual(withoutArrival(before));
    expect(casesOf(laterDb)).toEqual(casesOf(firstDb));
    const daysOn = ({ arrivedAt: at }: Item) =>
      new Date(at.getFullYear(), at.getMonth(), at.getDate() + DAYS_LATER, at.getHours(), at.getMinutes());
    expect(after.map((i) => i.arrivedAt)).toEqual(before.map(daysOn));
  });
});
