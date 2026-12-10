import { describe, expect, it } from "vitest";
import type { Db } from "@/server/db/client";
import { feedbackItems } from "@/server/db/schema";
import { ACTION_RULES } from "@/server/rules/action-rules";
import { createTestDb } from "./helpers";

type Row = Record<string, string | number | null>;
type Write = (db: Db) => void;

const ITEM: Row = {
  submission_id: "0f9c2d4e-1a2b-4c3d-8e4f-5a6b7c8d9e01",
  arrived_at: Date.UTC(2026, 10, 3, 15),
  message: "The lid of the teapot was cracked.",
  customer_name: "Priya Shah",
  customer_email: "priya@example.com",
  rating: 2,
  channel: "web",
  theme: "product_quality",
  theme_evidence: JSON.stringify({ kind: "keywords", keywords: ["cracked"] }),
  sentiment: "negative",
  sentiment_evidence: JSON.stringify({ kind: "rating", rating: 2 }),
  urgency: "medium",
  urgency_evidence: JSON.stringify({ kind: "default" }),
  action: "open_case",
  action_rule: 3,
  action_reason: "Negative feedback needs a case so someone follows it up.",
};
const SECOND_ID = "0f9c2d4e-1a2b-4c3d-8e4f-5a6b7c8d9e02";
const THIRD_ID = "0f9c2d4e-1a2b-4c3d-8e4f-5a6b7c8d9e03";
const REPEATED_SUBMISSION: typeof feedbackItems.$inferInsert = {
  submissionId: SECOND_ID,
  arrivedAt: new Date(Date.UTC(2026, 10, 3, 16)),
  message: "The lid was cracked, as I said.",
  customerName: "Priya Shah",
  customerEmail: "priya@example.com",
  theme: "product_quality",
  themeEvidence: { kind: "default" },
  sentiment: "neutral",
  sentimentEvidence: { kind: "default" },
  urgency: "low",
  urgencyEvidence: { kind: "default" },
  action: "no_action",
  actionRule: ACTION_RULES.length,
  actionReason: "No rule called for an action, so the feedback is only counted.",
};

function insert(db: Db, table: string, row: Row, verb = "INSERT"): void {
  const columns = Object.keys(row);
  const values = columns.map((column) => `@${column}`);
  db.$client
    .prepare(`${verb} INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")})`)
    .run(row);
}

function snapshot(db: Db) {
  return {
    items: db.$client.prepare("SELECT * FROM feedback_items ORDER BY number").all(),
    cases: db.$client.prepare("SELECT * FROM cases ORDER BY number").all(),
  };
}

/** Item 1 with case 1, and item 2 with no case. */
function withTwoItems(): Db {
  const db = createTestDb();
  insert(db, "feedback_items", ITEM);
  insert(db, "feedback_items", { ...ITEM, submission_id: SECOND_ID });
  insert(db, "cases", { item_number: 1 });
  return db;
}

const newItem =
  (overrides: Row): Write =>
  (db) =>
    insert(db, "feedback_items", { ...ITEM, submission_id: THIRD_ID, ...overrides });

const setCase =
  (column: "status" | "owner", value: string): Write =>
  (db) =>
    db.$client.prepare(`UPDATE cases SET ${column} = ? WHERE number = 1`).run(value);

const failedCheck = (name: string) => `CHECK constraint failed: ${name}`;

const ITEM_DELETE_REFUSED = "feedback items are never deleted";

describe("the data file's tables", () => {
  it("abort any update of a feedback item and keep the row as it arrived", () => {
    const db = withTwoItems();
    const before = snapshot(db);
    expect(before.items).toHaveLength(2);

    expect(() =>
      db.$client.prepare("UPDATE feedback_items SET message = 'edited' WHERE number = 1").run(),
    ).toThrow("feedback items keep what they got on arrival");
    expect(snapshot(db)).toEqual(before);
  });

  it.each<[name: string, write: Write, error: string]>([
    [
      "a second case for one item",
      (db) => insert(db, "cases", { item_number: 1 }),
      "UNIQUE constraint failed: cases.item_number",
    ],
    [
      "a case for a missing item",
      (db) => insert(db, "cases", { item_number: 99 }),
      "FOREIGN KEY constraint failed",
    ],
    [
      "a repeated submission id",
      (db) => insert(db, "feedback_items", ITEM),
      "UNIQUE constraint failed: feedback_items.submission_id",
    ],
    ["a rating of 6", newItem({ rating: 6 }), failedCheck("feedback_items_rating_ck")],
    ["the channel fax", newItem({ channel: "fax" }), failedCheck("feedback_items_channel_ck")],
    ["the theme shipping", newItem({ theme: "shipping" }), failedCheck("feedback_items_theme_ck")],
    ["the sentiment angry", newItem({ sentiment: "angry" }), failedCheck("feedback_items_sentiment_ck")],
    ["the urgency urgent", newItem({ urgency: "urgent" }), failedCheck("feedback_items_urgency_ck")],
    ["the action refund", newItem({ action: "refund" }), failedCheck("feedback_items_action_ck")],
    [
      "a rule past the last",
      newItem({ action_rule: ACTION_RULES.length + 1 }),
      failedCheck("feedback_items_rule_ck"),
    ],
    ["the case status closed", setCase("status", "closed"), failedCheck("cases_status_ck")],
    ["an owner outside the staff", setCase("owner", "Pat Doyle"), failedCheck("cases_owner_ck")],
    [
      "a delete of an item",
      (db) => db.$client.prepare("DELETE FROM feedback_items WHERE number = 2").run(),
      ITEM_DELETE_REFUSED,
    ],
    [
      "an INSERT OR REPLACE over an item's number",
      (db) =>
        insert(
          db,
          "feedback_items",
          { ...ITEM, number: 2, submission_id: THIRD_ID, message: "Replaced." },
          "INSERT OR REPLACE",
        ),
      ITEM_DELETE_REFUSED,
    ],
  ])("reject %s and leave both tables unchanged", (_name, write, error) => {
    const db = withTwoItems();
    const before = snapshot(db);

    expect(() => write(db)).toThrow(error);
    expect(snapshot(db)).toEqual(before);
  });

  it("skip a repeated submission id on conflict-do-nothing, returning no row and no error", () => {
    const db = withTwoItems();
    const before = snapshot(db);

    const row = db
      .insert(feedbackItems)
      .values(REPEATED_SUBMISSION)
      .onConflictDoNothing({ target: feedbackItems.submissionId })
      .returning({ number: feedbackItems.number })
      .get();

    expect(row).toBeUndefined();
    expect(snapshot(db)).toEqual(before);
  });
});

const SURVEY_TABLES = [
  "surveys",
  "survey_questions",
  "survey_options",
  "survey_settings",
  "survey_sends",
  "survey_responses",
  "survey_answers",
] as const;
const TOKEN = "t".repeat(43);
const OTHER_TOKEN = "u".repeat(43);
const SEND: Row = {
  survey_number: 1,
  sent_at: Date.UTC(2026, 10, 4, 9),
  customer_name: "Priya Shah",
  customer_email: "priya@example.com",
  channel: "web",
};
const RESPONSE: Row = { arrived_at: Date.UTC(2026, 10, 4, 10), score: 3 };

const surveySnapshot = (db: Db) =>
  Object.fromEntries(SURVEY_TABLES.map((table) => [table, db.$client.prepare(`SELECT * FROM ${table}`).all()]));

/**
 * Cases 1 and 2 (items 1 and 3); send 1 for case 1, answered by response 1, which opened item 2; seeded send 2,
 * with no case, not answered.
 */
function withAnsweredSend(): Db {
  const db = withTwoItems();
  newItem({})(db);
  insert(db, "cases", { item_number: 3 });
  insert(db, "survey_sends", { ...SEND, case_number: 1, token: TOKEN });
  insert(db, "survey_sends", { ...SEND, case_number: null, token: null });
  insert(db, "survey_responses", { ...RESPONSE, send_number: 1, follow_up_item_number: 2 });
  return db;
}

describe("the survey tables", () => {
  it.each<[name: string, write: Write, error: string]>([
    [
      "a second response to one send",
      (db) => insert(db, "survey_responses", { ...RESPONSE, send_number: 1 }),
      "UNIQUE constraint failed: survey_responses.send_number",
    ],
    [
      "a second send for one case",
      (db) => insert(db, "survey_sends", { ...SEND, case_number: 1, token: OTHER_TOKEN }),
      "UNIQUE constraint failed: survey_sends.case_number",
    ],
    [
      "a send for a case without a token",
      (db) => insert(db, "survey_sends", { ...SEND, case_number: 2, token: null }),
      failedCheck("survey_sends_link_ck"),
    ],
    [
      "a send with a token but no case",
      (db) => insert(db, "survey_sends", { ...SEND, case_number: null, token: OTHER_TOKEN }),
      failedCheck("survey_sends_link_ck"),
    ],
    [
      "a second send with the same token, on another case",
      (db) => insert(db, "survey_sends", { ...SEND, case_number: 2, token: TOKEN }),
      "UNIQUE constraint failed: survey_sends.token",
    ],
    [
      "a second response naming the same follow-up item, on another send",
      (db) => insert(db, "survey_responses", { ...RESPONSE, send_number: 2, follow_up_item_number: 2 }),
      "UNIQUE constraint failed: survey_responses.follow_up_item_number",
    ],
    [
      "a second setting row",
      (db) =>
        insert(db, "survey_settings", {
          id: 2,
          enabled: 0,
          survey_number: 1,
          recommend_low: 6,
          satisfaction_low: 2,
          ease_low: 2,
        }),
      failedCheck("survey_settings_one_row_ck"),
    ],
    [
      "a second recommend survey",
      (db) => insert(db, "surveys", { name: "Recommend again", kind: "recommend", updated_at: Date.UTC(2026, 10, 4) }),
      "UNIQUE constraint failed: surveys.kind",
    ],
    [
      "option points of 101",
      (db) => insert(db, "survey_options", { question_number: 1, position: 1, text: "Great", points: 101 }),
      failedCheck("survey_options_points_ck"),
    ],
  ])("reject %s and leave every survey table unchanged", (_name, write, error) => {
    const db = withAnsweredSend();
    const before = surveySnapshot(db);
    expect(before.survey_sends).toHaveLength(2);
    expect(before.survey_responses).toHaveLength(1);

    expect(() => write(db)).toThrow(error);
    expect(surveySnapshot(db)).toEqual(before);
  });
});
