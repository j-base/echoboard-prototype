import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import type { CaseStatus, Channel } from "@/lib/domain";
import { setCaseStatus } from "@/server/db/case-writes";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems, surveySends } from "@/server/db/schema";
import { intake } from "@/server/intake/intake";
import { changeStatusAndSend } from "@/server/surveys/send-on-resolve";
import { SURVEY_TOKEN_FORM } from "@/server/surveys/survey-token";
import { createTestDb } from "./helpers";

type Arrange = (db: Db) => void;

const DECOY = 1;
const TARGET = 2;
const DECOY_ITEM = 2;
const TARGET_ITEM = 3;
const SENT_AT = new Date(Date.UTC(2026, 10, 5, 14));
const GREETING = {
  submissionId: "3b8f6a1c-2d4e-4f5a-9b6c-7d8e9f0a1b00",
  message: "Just saying hello.",
  name: "Ivo Petrov",
  email: "ivo@example.com",
  channel: "phone",
  rating: "",
};
const COMPLAINT = { message: "I was charged twice and need it fixed urgently", rating: "1" };
const PEOPLE = [
  { submissionId: "3b8f6a1c-2d4e-4f5a-9b6c-7d8e9f0a1b01", name: "Elif Kaya", email: "elif@example.com" },
  { submissionId: "3b8f6a1c-2d4e-4f5a-9b6c-7d8e9f0a1b02", name: "Tom Okafor", email: "tom@example.com" },
];

/**
 * Item 1 opens no case, so case 1 (the decoy, by email) sits on item 2 and case 2 (the target, on `channel`) on
 * item 3: a read keyed on the case number finds another item. Both cases new, made through intake.
 */
async function twoCases(channel: Channel | "" = "web"): Promise<Db> {
  const db = createTestDb();
  expect(await intake(db, GREETING)).toMatchObject({ status: "saved", itemNumber: 1, caseNumber: null });
  const channels = ["email", channel];
  for (const [i, person] of PEOPLE.entries()) {
    await intake(db, { ...COMPLAINT, ...person, channel: channels[i] });
  }
  const made = db.select({ number: cases.number, itemNumber: cases.itemNumber }).from(cases).all();
  expect(made).toEqual([
    { number: DECOY, itemNumber: DECOY_ITEM },
    { number: TARGET, itemNumber: TARGET_ITEM },
  ]);
  expect(made.every((c) => c.number !== c.itemNumber)).toBe(true);
  return db;
}

const run = (db: Db, sql: string, ...params: unknown[]) => db.$client.prepare(sql).run(...params);
const settingOn: Arrange = (db) => run(db, "UPDATE survey_settings SET enabled = 1");
const resolve = (db: Db, n = TARGET) => changeStatusAndSend(db, n, "resolved", { now: SENT_AT });
const reopen: Arrange = (db) => changeStatusAndSend(db, TARGET, "in_progress", { now: SENT_AT });
const statusOf = (db: Db, n: number) => db.select().from(cases).where(eq(cases.number, n)).get()?.status;
const sendsFor = (db: Db, n: number) => db.select().from(surveySends).where(eq(surveySends.caseNumber, n)).all();
const customerOf = (db: Db, itemNumber: number) =>
  db
    .select({
      customerName: feedbackItems.customerName,
      customerEmail: feedbackItems.customerEmail,
      channel: feedbackItems.channel,
    })
    .from(feedbackItems)
    .where(eq(feedbackItems.number, itemNumber))
    .get();
const surveyOf = (db: Db, kind: string) =>
  (db.$client.prepare("SELECT number FROM surveys WHERE kind = ?").get(kind) as { number: number }).number;

/** A seeded send with no case, answered by a response that opened `itemNumber`. */
const openedBySurvey =
  (itemNumber: number): Arrange =>
  (db) => {
    run(
      db,
      "INSERT INTO survey_sends (survey_number, sent_at, customer_name, customer_email) VALUES (1, ?, 'Ana Ruiz', 'ana@example.com')",
      SENT_AT.getTime(),
    );
    run(
      db,
      "INSERT INTO survey_responses (send_number, arrived_at, score, follow_up_item_number) VALUES (last_insert_rowid(), ?, 2, ?)",
      SENT_AT.getTime(),
      itemNumber,
    );
  };

const both =
  (...steps: Arrange[]): Arrange =>
  (db) => {
    for (const step of steps) step(db);
  };

describe("changeStatusAndSend", () => {
  it("makes the case's one send when it moves into resolved with the follow-up survey on", async () => {
    const db = await twoCases();
    settingOn(db);

    expect(resolve(db)).toBe("updated");
    expect(statusOf(db, TARGET)).toBe("resolved");
    expect(sendsFor(db, TARGET)).toEqual([
      {
        number: 1,
        surveyNumber: surveyOf(db, "recommend"),
        caseNumber: TARGET,
        token: expect.stringMatching(SURVEY_TOKEN_FORM),
        sentAt: SENT_AT,
        customerName: "Tom Okafor",
        customerEmail: "tom@example.com",
        channel: "web",
      },
    ]);
    expect(customerOf(db, TARGET_ITEM)).toEqual({ customerName: "Tom Okafor", customerEmail: "tom@example.com", channel: "web" });
    expect(customerOf(db, TARGET)).toEqual({ customerName: "Elif Kaya", customerEmail: "elif@example.com", channel: "email" });
    expect([statusOf(db, DECOY), sendsFor(db, DECOY)]).toEqual(["new", []]);
  });

  it("takes the immediate lock, so a second writer waits instead of failing its later write", async () => {
    const db = await twoCases();
    settingOn(db);
    const transaction = vi.spyOn(db, "transaction");

    resolve(db);
    expect(transaction).toHaveBeenCalledOnce();
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { behavior: "immediate" });
  });

  it("gives the send no channel when the case's item has none", async () => {
    const db = await twoCases("");
    settingOn(db);

    resolve(db);
    expect(sendsFor(db, TARGET).map((send) => send.channel)).toEqual([null]);
  });

  it.each<[string, Arrange, CaseStatus]>([
    ["a move to In progress", settingOn, "in_progress"],
    ["the follow-up survey off", () => undefined, "resolved"],
    ["the setting row deleted", both(settingOn, (db) => run(db, "DELETE FROM survey_settings")), "resolved"],
    [
      "a case resolved with the survey off, then resolved again once it is on",
      both((db) => resolve(db), settingOn),
      "resolved",
    ],
    ["a case a survey response opened", both(settingOn, openedBySurvey(TARGET_ITEM)), "resolved"],
  ])("makes no send for %s, and still saves the status", async (_name, arrange, status) => {
    const db = await twoCases();
    arrange(db);

    expect(changeStatusAndSend(db, TARGET, status, { now: SENT_AT })).toBe("updated");
    expect(statusOf(db, TARGET)).toBe(status);
    expect(sendsFor(db, TARGET)).toEqual([]);
    expect(statusOf(db, DECOY)).toBe("new");
  });

  it("keeps a case's earlier send, and makes no other, when it is reopened and resolved again", async () => {
    const db = await twoCases();
    settingOn(db);
    resolve(db);
    reopen(db);
    const earlier = sendsFor(db, TARGET);
    expect(earlier).toHaveLength(1);

    expect(resolve(db)).toBe("updated");
    expect(sendsFor(db, TARGET)).toEqual(earlier);
  });

  it.each<[string, Arrange, string]>([
    [
      "a case resolved as the seed resolves one, reopened and resolved",
      both((db) => setCaseStatus(db, TARGET, "resolved"), settingOn, reopen),
      "recommend",
    ],
    [
      "a case when a survey response opened another case's item",
      both(settingOn, openedBySurvey(DECOY_ITEM)),
      "recommend",
    ],
    [
      "the setting naming the satisfaction survey",
      both(settingOn, (db) => run(db, "UPDATE survey_settings SET survey_number = 2")),
      "satisfaction",
    ],
  ])("makes exactly one send on resolve for %s, on the setting's survey", async (_name, arrange, kind) => {
    const db = await twoCases();
    arrange(db);
    expect(sendsFor(db, TARGET)).toEqual([]);

    expect(resolve(db)).toBe("updated");
    const made = sendsFor(db, TARGET);
    expect(made).toHaveLength(1);
    expect(made[0].surveyNumber).toBe(surveyOf(db, kind));
  });

  it("answers not_found for an unknown case and writes nothing", async () => {
    const db = await twoCases();
    settingOn(db);
    const before = { cases: db.select().from(cases).all(), sends: db.select().from(surveySends).all() };

    expect(resolve(db, 3)).toBe("not_found");
    expect({ cases: db.select().from(cases).all(), sends: db.select().from(surveySends).all() }).toEqual(before);
  });

  it("rolls the status back with the send when the send cannot be saved", async () => {
    const db = await twoCases();
    settingOn(db);
    db.$client.exec(
      "CREATE TRIGGER refuse_sends BEFORE INSERT ON survey_sends BEGIN SELECT RAISE(ABORT, 'send refused'); END",
    );

    expect(() => resolve(db)).toThrow("send refused");
    expect(statusOf(db, TARGET)).toBe("new");
    expect(db.select().from(surveySends).all()).toEqual([]);
  });
});
