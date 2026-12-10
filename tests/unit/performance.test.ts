import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { today } from "@/lib/local-date";
import type { Db } from "@/server/db/client";
import { intake } from "@/server/intake/intake";
import { listCases } from "@/server/queries/cases";
import { dashboardCounts, firstItemDay } from "@/server/queries/dashboard";
import { parseDateRange } from "@/server/queries/date-range";
import { listWorklist } from "@/server/queries/worklist";
import { createTestDb } from "./helpers";

const ITEMS = 500;
// A tenth of the one second a page may take, which leaves the rest for rendering.
const QUERY_BUDGET_MS = 100;
const NOW = new Date(2026, 11, 7, 12, 0);

// Half of these open a case.
const MESSAGES = [
  "I was charged twice for my order and need it fixed urgently",
  "The lamp is broken and I am disappointed.",
  "My order arrived early. Thank you!",
  "Do you sell gift cards?",
];

/** One item a day for 500 days before NOW, through intake. */
async function fiveHundredItems(): Promise<Db> {
  const db = createTestDb();
  for (let i = 0; i < ITEMS; i++) {
    const raw = {
      submissionId: randomUUID(),
      message: MESSAGES[i % MESSAGES.length],
      name: "Ada Lin",
      email: "ada@example.org",
      rating: "",
      channel: "",
    };
    const now = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - ITEMS + i, 12, 0);
    await intake(db, raw, { now });
  }
  return db;
}

function timed<T>(read: () => T): { result: T; ms: number } {
  const start = performance.now();
  const result = read();
  return { result, ms: performance.now() - start };
}

describe("queries at 500 items", () => {
  it("list items and cases and count every day each within the budget", async () => {
    const db = await fiveHundredItems();

    const worklist = timed(() => listWorklist(db));
    const caseList = timed(() => listCases(db));
    const counts = timed(() => {
      const range = parseDateRange({}, today(NOW), firstItemDay(db));
      if (!range.ok) throw new Error(range.error);
      return dashboardCounts(db, range.from, range.to);
    });

    expect([worklist.result.length, caseList.result.length]).toEqual([ITEMS, ITEMS / 2]);
    expect([counts.result.total, counts.result.daily.length]).toEqual([ITEMS, ITEMS + 1]);
    expect(worklist.ms).toBeLessThan(QUERY_BUDGET_MS);
    expect(caseList.ms).toBeLessThan(QUERY_BUDGET_MS);
    expect(counts.ms).toBeLessThan(QUERY_BUDGET_MS);
  });
});
