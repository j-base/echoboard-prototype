import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Sentiment, Theme } from "@/lib/domain";
import type { Db } from "@/server/db/client";
import { intake } from "@/server/intake/intake";
import { dashboardCounts, firstItemDay } from "@/server/queries/dashboard";
import { createTestDb } from "./helpers";

const OCT_31_EVENING = new Date(2026, 9, 31, 20, 30);

async function addItem(db: Db, now: Date, theme: Theme = "billing", sentiment: Sentiment = "neutral") {
  const evidence = { kind: "default" } as const;
  const answer = {
    theme: { value: theme, evidence },
    sentiment: { value: sentiment, evidence },
    urgency: { value: "low", evidence },
  } as const;
  const raw = {
    submissionId: randomUUID(),
    message: "A message",
    name: "Ada Lin",
    email: "ada@example.org",
    rating: "",
    channel: "",
  };
  expect(await intake(db, raw, { now, classifier: { classify: async () => answer } })).toMatchObject({
    status: "saved",
  });
}

const sum = (counts: number[]) => counts.reduce((total, n) => total + n, 0);

describe("dashboard counts", () => {
  beforeAll(() => {
    expect(OCT_31_EVENING.toISOString().slice(0, 10)).toBe("2026-11-01");
  });

  it("counts both end days by local day and nothing just outside them", async () => {
    const db = createTestDb();
    await addItem(db, new Date(2026, 9, 30, 23, 59), "website", "positive");
    await addItem(db, new Date(2026, 9, 31, 0, 0), "billing", "negative");
    await addItem(db, OCT_31_EVENING, "delivery", "neutral");
    await addItem(db, new Date(2026, 10, 2, 23, 59), "billing", "neutral");
    await addItem(db, new Date(2026, 10, 3, 0, 0), "website", "positive");

    const counts = dashboardCounts(db, "2026-10-31", "2026-11-02");

    expect(counts).toEqual({
      total: 3,
      byTheme: { billing: 2, delivery: 1, product_quality: 0, support: 0, website: 0 },
      bySentiment: { positive: 0, neutral: 2, negative: 1 },
      daily: [
        { day: "2026-10-31", count: 2 },
        { day: "2026-11-01", count: 0 },
        { day: "2026-11-02", count: 1 },
      ],
    });
    const breakdowns = [counts.byTheme, counts.bySentiment].map((c) => sum(Object.values(c)));
    expect([...breakdowns, sum(counts.daily.map((d) => d.count))]).toEqual([3, 3, 3]);
  });

  it("lists each day of a 366-day range ending on the last day of year 9999", async () => {
    const db = createTestDb();
    await addItem(db, new Date(9999, 11, 31, 12, 0));

    const counts = dashboardCounts(db, "9998-12-30", "9999-12-31");

    expect([counts.total, counts.daily.length]).toEqual([1, 367]);
    expect(counts.daily.at(-1)).toEqual({ day: "9999-12-31", count: 1 });
  });

  it("gives the local day of the earliest arrival as the first day, or null with no items", async () => {
    const db = createTestDb();
    expect(firstItemDay(db)).toBeNull();

    await addItem(db, new Date(2026, 10, 2, 9, 0));
    await addItem(db, OCT_31_EVENING);

    expect(firstItemDay(db)).toBe("2026-10-31");
  });
});
