import { describe, expect, it } from "vitest";
import type { Sentiment, Theme, Urgency } from "@/lib/domain";
import type { Classification } from "@/server/classifier/types";
import type { Db } from "@/server/db/client";
import { setCaseOwner, setCaseStatus } from "@/server/db/case-writes";
import { intake } from "@/server/intake/intake";
import { getCase, listCases } from "@/server/queries/cases";
import { getItem, listWorklist } from "@/server/queries/worklist";
import { decideAction } from "@/server/rules/action-rules";
import { createTestDb } from "./helpers";

const NOV_1 = new Date(2026, 10, 1, 8, 0);
const NOV_2 = new Date(2026, 10, 2, 9, 0);
const NOV_3 = new Date(2026, 10, 3, 10, 0);

const ESCALATION: Classification = {
  theme: { value: "billing", evidence: { kind: "keywords", keywords: ["charged"] } },
  sentiment: { value: "negative", evidence: { kind: "rating", rating: 1 } },
  urgency: { value: "high", evidence: { kind: "keywords", keywords: ["urgently"] } },
};

function labels(theme: Theme, sentiment: Sentiment, urgency: Urgency): Classification {
  const evidence = { kind: "default" } as const;
  return {
    theme: { value: theme, evidence },
    sentiment: { value: sentiment, evidence },
    urgency: { value: urgency, evidence },
  };
}

const submission = (n: number) => ({
  submissionId: `9a8b7c6d-1e2f-4a3b-8c4d-00000000000${n}`,
  message: `Message ${n}`,
  name: `Customer ${n}`,
  email: `customer${n}@example.com`,
  rating: n === 2 ? "1" : "",
  channel: n === 2 ? "web" : "",
});

/**
 * Items 1 to 5 and cases 1 to 3. Items 2, 3 and 5 share an arrival;
 * item 4 arrived first but came in last but one.
 */
async function fiveItems(): Promise<Db> {
  const db = createTestDb();
  const arrivals: [Date, Classification][] = [
    [NOV_2, labels("delivery", "positive", "low")],
    [NOV_3, ESCALATION],
    [NOV_3, labels("website", "neutral", "low")],
    [NOV_1, labels("delivery", "negative", "medium")],
    [NOV_3, labels("support", "negative", "medium")],
  ];
  for (const [index, [now, answer]] of arrivals.entries()) {
    const classifier = { classify: async () => answer };
    expect(await intake(db, submission(index + 1), { now, classifier })).toMatchObject({ status: "saved" });
  }
  setCaseOwner(db, 2, "Ravi Menon");
  setCaseStatus(db, 2, "in_progress");
  return db;
}

const decision = decideAction({ theme: "billing", sentiment: "negative", urgency: "high" });
const ITEM_2_CONTENT = {
  arrivedAt: NOV_3,
  message: "Message 2",
  customerName: "Customer 2",
  customerEmail: "customer2@example.com",
  rating: 1,
  channel: "web",
  theme: "billing",
  themeEvidence: ESCALATION.theme.evidence,
  sentiment: "negative",
  sentimentEvidence: ESCALATION.sentiment.evidence,
  urgency: "high",
  urgencyEvidence: ESCALATION.urgency.evidence,
  action: "escalate",
  actionRule: decision.rule,
  actionReason: decision.reason,
};

describe("queries", () => {
  it("lists the worklist newest first, the higher number first at an equal arrival", async () => {
    const db = await fiveItems();

    const rows = listWorklist(db);

    expect(rows.map((r) => [r.number, r.caseNumber])).toEqual([
      [5, 3],
      [3, null],
      [2, 1],
      [1, null],
      [4, 2],
    ]);
    expect(rows[2]).toEqual({
      number: 2,
      arrivedAt: NOV_3,
      customerName: "Customer 2",
      message: "Message 2",
      theme: "billing",
      sentiment: "negative",
      urgency: "high",
      action: "escalate",
      actionReason: decision.reason,
      caseNumber: 1,
    });
  });

  it("lists cases by their item's arrival, newest first, then the higher case number", async () => {
    const db = await fiveItems();

    expect(listCases(db)).toEqual([
      { number: 3, theme: "support", escalated: false, status: "new", owner: null, arrivedAt: NOV_3 },
      { number: 1, theme: "billing", escalated: true, status: "new", owner: null, arrivedAt: NOV_3 },
      {
        number: 2,
        theme: "delivery",
        escalated: false,
        status: "in_progress",
        owner: "Ravi Menon",
        arrivedAt: NOV_1,
      },
    ]);
  });

  it("gives an item by its number with its labels, evidence, decision and case", async () => {
    const db = await fiveItems();

    expect(getItem(db, 2)).toEqual({ number: 2, ...ITEM_2_CONTENT, caseNumber: 1 });
    expect(getItem(db, 1)).toMatchObject({ number: 1, action: "thank_you", caseNumber: null });
  });

  it("gives a case by its number with its item's fields, escalated only for an escalation", async () => {
    const db = await fiveItems();

    expect(getCase(db, 1)).toEqual({
      number: 1,
      itemNumber: 2,
      status: "new",
      owner: null,
      escalated: true,
      ...ITEM_2_CONTENT,
    });
    expect(getCase(db, 2)).toMatchObject({
      number: 2,
      itemNumber: 4,
      status: "in_progress",
      owner: "Ravi Menon",
      escalated: false,
      action: "open_case",
    });
  });

  it.each([
    ["an item", (db: Db) => getItem(db, 6)],
    ["a case", (db: Db) => getCase(db, 4)],
  ])("gives null for %s with an unknown number", async (_name, read) => {
    const db = await fiveItems();

    expect(read(db)).toBeNull();
  });
});
