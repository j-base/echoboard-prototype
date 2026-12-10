import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import type { AnswerRow } from "@/lib/survey-domain";
import { KeywordClassifier } from "@/server/classifier/keyword-classifier";
import type { Classifier } from "@/server/classifier/types";
import { openDatabase, type Db } from "@/server/db/client";
import { cases, feedbackItems, surveyAnswers, surveyResponses } from "@/server/db/schema";
import { intake } from "@/server/intake/intake";
import { intakeSurveyResponse, type RawSurveyAnswer } from "@/server/intake/survey-intake";
import { changeStatusAndSend } from "@/server/surveys/send-on-resolve";
import { createTestDb, MIGRATIONS_FOLDER } from "./helpers";

const ARRIVED = new Date(2026, 10, 9, 10, 15);
const SENT_AT = new Date(2026, 10, 5, 14);
const CLASSIFIER_DELAY_MS = 20;
const TOKEN_LENGTH = 43;

const RECOMMEND = 1;
const SATISFACTION = 2;
const EASE = 3;
const CUSTOM = 4;

// Three items open no case and two seeded sends come first, so the target's item, case, send and response differ.
const DECOY_CASE = 1;
const DECOY_ITEM = 4;
const TARGET_CASE = 2;
const TARGET_ITEM = 5;
const DECOY_SEND = 3;
const TARGET_SEND = 4;
const RESPONSE = 1;
const FOLLOW_UP_ITEM = 6;
const FOLLOW_UP_CASE = 3;
const ITEMS_BEFORE = 5;
const CASES_BEFORE = 2;

const TARGET_TOKEN = "Target-link_".padEnd(TOKEN_LENGTH, "a");
const DECOY_TOKEN = "Decoy-link_".padEnd(TOKEN_LENGTH, "b");
const REFUND_COMMENT = "The refund took two weeks to come through.";
const SCORE_MISSING = "Choose a score.";

const hello = (n: number) => ({
  submissionId: `6d0e2c4a-1b3f-4a5c-8d7e-9f0a1b2c3d0${n}`,
  message: "Just saying hello.",
  name: "Ivo Petrov",
  email: "ivo@example.com",
  rating: "",
  channel: "",
});
const DECOY_COMPLAINT = {
  submissionId: "6d0e2c4a-1b3f-4a5c-8d7e-9f0a1b2c3d11",
  message: "I was charged twice and need it fixed urgently",
  name: "Elif Kaya",
  email: "elif@example.com",
  rating: "1",
  channel: "email",
};
const TARGET_COMPLAINT = {
  submissionId: "6d0e2c4a-1b3f-4a5c-8d7e-9f0a1b2c3d12",
  message: "My parcel is late and I need it fixed urgently",
  name: "Tom Okafor",
  email: "tom@example.com",
  rating: "1",
  channel: "web",
};

const keywords = new KeywordClassifier();
const byKeywords: Classifier["classify"] = (input) => keywords.classify(input);
const refuse: Classifier["classify"] = async () => {
  throw new Error("classifier unavailable");
};

const run = (db: Db, sql: string, ...params: unknown[]) => db.$client.prepare(sql).run(...params);
const answer = (fields: Record<string, unknown>, token: unknown = TARGET_TOKEN): RawSurveyAnswer => ({ token, fields });
const saved = (followUpCaseNumber: number | null) => ({ status: "saved", responseNumber: RESPONSE, followUpCaseNumber });

function rows(db: Db) {
  return {
    responses: db.select().from(surveyResponses).all(),
    answers: db.select().from(surveyAnswers).all(),
    items: db.select().from(feedbackItems).all(),
    cases: db.select().from(cases).all(),
  };
}

/** A classifier that answers only once `release` is called, so a test can act while it works. */
function gated(answerWith: Classifier["classify"]) {
  const gate = Promise.withResolvers<void>();
  const classify = vi.fn<Classifier["classify"]>(async (input) => {
    await gate.promise;
    return answerWith(input);
  });
  return { classifier: { classify }, release: () => gate.resolve() };
}

function slowed(ms: number) {
  const classify = vi.fn<Classifier["classify"]>(async (input) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    return byKeywords(input);
  });
  return { classify };
}

/** Runs `step` just before the first transaction opens, as another writer landing at the answer's arrival. */
function atTheLock(db: Db, step: () => void): void {
  const transaction = db.transaction.bind(db);
  vi.spyOn(db, "transaction").mockImplementationOnce(((fn, config) => {
    step();
    return transaction(fn, config);
  }) as typeof db.transaction);
}

function addCustomSurvey(db: Db): void {
  db.$client.exec(`
    INSERT INTO surveys (number, name, kind, updated_at) VALUES (${CUSTOM}, 'Order check', 'custom', 0);
    INSERT INTO survey_questions (number, survey_number, position, text, answer_type) VALUES
      (4, ${CUSTOM}, 1, 'Did the order arrive whole?', 'single_choice'),
      (5, ${CUSTOM}, 2, 'How was the speed?', 'single_choice'),
      (6, ${CUSTOM}, 3, 'One word for us?', 'short_answer'),
      (7, ${CUSTOM}, 4, 'Anything else?', 'long_answer');
    INSERT INTO survey_options (number, question_number, position, text, points) VALUES
      (1, 4, 1, 'Yes', 10), (2, 4, 2, 'No', -5), (3, 5, 1, 'Fast', 1), (4, 5, 2, 'Slow', 0);
  `);
}

/** A decoy case and the target case, resolved in that order with the follow-up survey on and set to `surveyNumber`. */
async function sentLinks(surveyNumber = RECOMMEND, db = createTestDb()): Promise<Db> {
  for (const n of [1, 2, 3]) await intake(db, hello(n));
  await intake(db, DECOY_COMPLAINT);
  await intake(db, TARGET_COMPLAINT);
  addCustomSurvey(db);
  const seededSend =
    "INSERT INTO survey_sends (survey_number, sent_at, customer_name, customer_email) VALUES (1, ?, 'Ana Ruiz', 'ana@example.com')";
  run(db, seededSend, SENT_AT.getTime());
  run(db, seededSend, SENT_AT.getTime());
  run(db, "UPDATE survey_settings SET enabled = 1, survey_number = ?", surveyNumber);
  changeStatusAndSend(db, DECOY_CASE, "resolved", { now: SENT_AT, token: () => DECOY_TOKEN });
  changeStatusAndSend(db, TARGET_CASE, "resolved", { now: SENT_AT, token: () => TARGET_TOKEN });
  expect(db.$client.prepare("SELECT number, case_number AS c FROM survey_sends WHERE token IS NOT NULL").all()).toEqual([
    { number: DECOY_SEND, c: DECOY_CASE },
    { number: TARGET_SEND, c: TARGET_CASE },
  ]);
  expect(db.select({ number: cases.number, item: cases.itemNumber }).from(cases).all()).toEqual([
    { number: DECOY_CASE, item: DECOY_ITEM },
    { number: TARGET_CASE, item: TARGET_ITEM },
  ]);
  return db;
}

describe("intakeSurveyResponse", () => {
  it("saves a low score's response, its answer, a follow-up item labelled from the score and a case, linked", async () => {
    const db = await sentLinks();
    // The send keeps its own copy of the customer, which the follow-up item takes over the case's item.
    run(db, "UPDATE survey_sends SET customer_email = 'tom.o@example.net', channel = 'chat' WHERE number = ?", TARGET_SEND);

    const result = await intakeSurveyResponse(db, answer({ q1: "3", comment: REFUND_COMMENT }), { now: ARRIVED });

    expect(result).toEqual(saved(FOLLOW_UP_CASE));
    const after = rows(db);
    expect(after.responses).toEqual([
      {
        number: RESPONSE,
        sendNumber: TARGET_SEND,
        arrivedAt: ARRIVED,
        score: 3,
        comment: REFUND_COMMENT,
        followUpItemNumber: FOLLOW_UP_ITEM,
      },
    ]);
    expect(after.answers).toEqual([{ responseNumber: RESPONSE, questionNumber: 1, rating: 3, optionNumber: null, text: null }]);
    expect(after.items.slice(ITEMS_BEFORE)).toEqual([
      {
        number: FOLLOW_UP_ITEM,
        submissionId: `survey-send-${TARGET_SEND}`,
        arrivedAt: ARRIVED,
        message: REFUND_COMMENT,
        customerName: "Tom Okafor",
        customerEmail: "tom.o@example.net",
        rating: null,
        channel: "chat",
        theme: "billing",
        themeEvidence: { kind: "keywords", keywords: ["refund"] },
        sentiment: "negative",
        sentimentEvidence: { kind: "survey_score", score: 3 },
        urgency: "medium",
        urgencyEvidence: { kind: "default" },
        action: "open_case",
        actionRule: 3,
        actionReason: "Negative feedback needs a case so someone follows it up.",
      },
    ]);
    expect(after.cases.slice(CASES_BEFORE)).toEqual([
      { number: FOLLOW_UP_CASE, itemNumber: FOLLOW_UP_ITEM, status: "new", owner: null },
    ]);
  });

  it.each<[name: string, surveyNumber: number, fields: Record<string, unknown>, score: number, answers: AnswerRow[]]>([
    ["a recommend 7", RECOMMEND, { q1: "7" }, 7, [{ questionNumber: 1, rating: 7, optionNumber: null, text: null }]],
    [
      "a custom survey's -5, ignoring a field it does not ask and reading a missing one as empty",
      CUSTOM,
      { q1: "0", q4: "2", q5: "4", q6: "  Quick  " },
      -5,
      [
        { questionNumber: 4, rating: null, optionNumber: 2, text: null },
        { questionNumber: 5, rating: null, optionNumber: 4, text: null },
        { questionNumber: 6, rating: null, optionNumber: null, text: "Quick" },
        { questionNumber: 7, rating: null, optionNumber: null, text: null },
      ],
    ],
  ])("saves %s with its answers and opens no follow-up", async (_name, surveyNumber, fields, score, answers) => {
    const db = await sentLinks(surveyNumber);
    const classifier = { classify: vi.fn<Classifier["classify"]>() };

    expect(await intakeSurveyResponse(db, answer(fields), { classifier, now: ARRIVED })).toEqual(saved(null));
    const after = rows(db);
    expect(after.responses).toEqual([
      { number: RESPONSE, sendNumber: TARGET_SEND, arrivedAt: ARRIVED, score, comment: null, followUpItemNumber: null },
    ]);
    expect(after.answers).toEqual(answers.map((row) => ({ responseNumber: RESPONSE, ...row })));
    expect([after.items.length, after.cases.length]).toEqual([ITEMS_BEFORE, CASES_BEFORE]);
    expect(classifier.classify).not.toHaveBeenCalled();
  });

  it.each<[name: string, surveyNumber: number, fields: Record<string, unknown>, message: string]>([
    [
      "a satisfaction 2 with no comment",
      SATISFACTION,
      { q2: "2" },
      "Scored 2 out of 5 on the satisfaction survey, with no comment.",
    ],
    [
      "a satisfaction 2 with a comment of only spaces and line breaks",
      SATISFACTION,
      { q2: "2", comment: "  \r\n \n  " },
      "Scored 2 out of 5 on the satisfaction survey, with no comment.",
    ],
    ["an ease 1 with no comment", EASE, { q3: "1" }, "Scored 1 out of 5 on the ease survey, with no comment."],
    ["a recommend 3 with no comment", RECOMMEND, { q1: "3" }, "Scored 3 out of 10 on the recommend survey, with no comment."],
  ])("gives %s the fixed line and the followed case's theme", async (_name, surveyNumber, fields, message) => {
    const db = await sentLinks(surveyNumber);

    expect(await intakeSurveyResponse(db, answer(fields), { now: ARRIVED })).toEqual(saved(FOLLOW_UP_CASE));
    const item = db.select().from(feedbackItems).where(eq(feedbackItems.number, FOLLOW_UP_ITEM)).get();
    expect(item).toMatchObject({
      message,
      theme: "delivery",
      themeEvidence: { kind: "case_theme", caseNumber: TARGET_CASE },
    });
    expect(rows(db).responses.map((r) => r.comment)).toEqual([null]);
  });

  it.each<[name: string, fields: Record<string, unknown>]>([
    ["a second answer", { q1: "3" }],
    ["an answer with no score", { q1: "" }],
  ])("answers %s to an answered link with the thank-you, classifying and saving nothing", async (_name, fields) => {
    const db = await sentLinks();
    expect(await intakeSurveyResponse(db, answer({ q1: "9" }), { now: ARRIVED })).toEqual(saved(null));
    const before = rows(db);
    const classifier = { classify: vi.fn<Classifier["classify"]>() };

    expect(await intakeSurveyResponse(db, answer(fields), { classifier, now: ARRIVED })).toEqual({ status: "answered" });
    expect(rows(db)).toEqual(before);
    expect(classifier.classify).not.toHaveBeenCalled();
  });

  it("saves one response, item and case for two low answers to one link in flight together", async () => {
    const db = await sentLinks();
    const classifier = slowed(CLASSIFIER_DELAY_MS);
    const low = answer({ q1: "2", comment: REFUND_COMMENT });

    const results = await Promise.all([
      intakeSurveyResponse(db, low, { classifier, now: ARRIVED }),
      intakeSurveyResponse(db, low, { classifier, now: ARRIVED }),
    ]);

    expect(results).toEqual([saved(FOLLOW_UP_CASE), { status: "answered" }]);
    expect(classifier.classify).toHaveBeenCalledTimes(2);
    const after = rows(db);
    expect([after.responses.length, after.items.length, after.cases.length]).toEqual([1, ITEMS_BEFORE + 1, CASES_BEFORE + 1]);
  });

  it.each<[name: string, answerWith: Classifier["classify"]]>([
    ["refuses", refuse],
    ["succeeds", byKeywords],
  ])("answers a low score with the thank-you when a high one is saved while its classifier waits and then %s", async (_name, answerWith) => {
    const db = await sentLinks();
    const { classifier, release } = gated(answerWith);

    const low = intakeSurveyResponse(db, answer({ q1: "2" }), { classifier, now: ARRIVED });
    expect(classifier.classify).toHaveBeenCalledOnce();
    expect(await intakeSurveyResponse(db, answer({ q1: "9" }), { now: ARRIVED })).toEqual(saved(null));
    release();

    expect(await low).toEqual({ status: "answered" });
    const after = rows(db);
    expect(after.responses.map((r) => [r.sendNumber, r.score, r.followUpItemNumber])).toEqual([[TARGET_SEND, 9, null]]);
    expect([after.items.length, after.cases.length]).toEqual([ITEMS_BEFORE, CASES_BEFORE]);
  });

  it("saves nothing when the follow-up item's submission id is taken, and the link still takes a later answer", async () => {
    const db = await sentLinks();
    const target = db.select().from(feedbackItems).where(eq(feedbackItems.number, TARGET_ITEM)).get();
    db.insert(feedbackItems)
      .values({ ...target!, number: undefined, submissionId: `survey-send-${TARGET_SEND}` })
      .run();
    const before = rows(db);

    await expect(intakeSurveyResponse(db, answer({ q1: "2" }), { now: ARRIVED })).rejects.toThrow(
      "UNIQUE constraint failed: feedback_items.submission_id",
    );
    expect(rows(db)).toEqual(before);
    expect(await intakeSurveyResponse(db, answer({ q1: "9" }), { now: ARRIVED })).toEqual(saved(null));
  });

  it.each<[name: string, trigger: string, create: string]>([
    ["the case", "fail_case", "BEFORE INSERT ON cases"],
    ["the response's link to its item", "fail_link", "BEFORE UPDATE OF follow_up_item_number ON survey_responses"],
  ])("rolls the whole answer back when %s cannot be saved, and a retry saves", async (_name, trigger, create) => {
    const db = await sentLinks();
    db.$client.exec(`CREATE TRIGGER ${trigger} ${create} BEGIN SELECT RAISE(ABORT, 'injected'); END`);
    const before = rows(db);
    const low = answer({ q1: "2" });

    await expect(intakeSurveyResponse(db, low, { now: ARRIVED })).rejects.toThrow("injected");
    expect(rows(db)).toEqual(before);
    db.$client.exec(`DROP TRIGGER ${trigger}`);
    expect(await intakeSurveyResponse(db, low, { now: ARRIVED })).toEqual(saved(FOLLOW_UP_CASE));
  });

  it.each<[name: string, surveyNumber: number, fields: Record<string, unknown>, errors: Record<string, string>]>([
    ["a recommend answer with no score", RECOMMEND, { comment: "Fine." }, { q1: SCORE_MISSING }],
    ["a recommend score of 11", RECOMMEND, { q1: "11" }, { q1: SCORE_MISSING }],
    ["an option of another question", CUSTOM, { q4: "3", q5: "4" }, { q4: "Choose an answer." }],
    [
      "a short answer of 301 characters",
      CUSTOM,
      { q4: "1", q5: "3", q6: "s".repeat(301) },
      { q6: "Keep your answer to 300 characters." },
    ],
    [
      "a long answer of 2,001 characters",
      CUSTOM,
      { q4: "1", q5: "3", q7: "l".repeat(2001) },
      { q7: "Keep your answer to 2,000 characters." },
    ],
    [
      "a comment of 2,001 characters",
      RECOMMEND,
      { q1: "9", comment: "c".repeat(2001) },
      { comment: "Keep your comment to 2,000 characters." },
    ],
  ])("answers %s with invalid, saving nothing", async (_name, surveyNumber, fields, errors) => {
    const db = await sentLinks(surveyNumber);
    const before = rows(db);

    expect(await intakeSurveyResponse(db, answer(fields), { now: ARRIVED })).toEqual({ status: "invalid", errors });
    expect(rows(db)).toEqual(before);
  });

  it("counts a CR LF line break in a comment as one character and stores it as LF", async () => {
    const db = await sentLinks();
    const comment = `${"a".repeat(990)}${"\r\n".repeat(20)}${"b".repeat(990)}`;

    expect(await intakeSurveyResponse(db, answer({ q1: "9", comment }), { now: ARRIVED })).toEqual(saved(null));
    expect(rows(db).responses.map((r) => r.comment)).toEqual([`${"a".repeat(990)}${"\n".repeat(20)}${"b".repeat(990)}`]);
  });

  it("refuses an answer whose classifier gives a theme outside the set, saving nothing and leaving the link waiting", async () => {
    const db = await sentLinks();
    const outside = async () => ({
      ...(await keywords.classify({ message: REFUND_COMMENT, rating: null })),
      theme: { value: "shipping", evidence: { kind: "default" } },
    });
    const classify = vi.fn(outside as Classifier["classify"]);
    const before = rows(db);

    expect(await intakeSurveyResponse(db, answer({ q1: "2" }), { classifier: { classify }, now: ARRIVED })).toEqual({
      status: "refused",
    });
    expect(classify).toHaveBeenCalledOnce();
    expect(rows(db)).toEqual(before);
  });

  it("keeps the low score in force when the answer arrived, though the setting changes while it is classified", async () => {
    const db = await sentLinks();
    const { classifier, release } = gated(byKeywords);

    const five = intakeSurveyResponse(db, answer({ q1: "5" }), { classifier, now: ARRIVED });
    run(db, "UPDATE survey_settings SET recommend_low = 4");
    release();

    expect(await five).toEqual(saved(FOLLOW_UP_CASE));
  });

  it("reads the low score in force when the answer takes the lock, and stamps the response with that moment", async () => {
    const db = await sentLinks();
    run(db, "UPDATE survey_settings SET recommend_low = 4");
    const earlier = new Date(2026, 10, 9, 10, 15);
    const atLock = new Date(2026, 10, 9, 10, 16);
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    vi.setSystemTime(earlier);
    atTheLock(db, () => {
      run(db, "UPDATE survey_settings SET recommend_low = 6");
      vi.setSystemTime(atLock);
    });

    expect(await intakeSurveyResponse(db, answer({ q1: "5" }))).toEqual(saved(FOLLOW_UP_CASE));
    expect(rows(db).responses.map((r) => r.arrivedAt)).toEqual([atLock]);
  });

  it("answers the thank-you when a response to the link lands as the answer takes the lock", async () => {
    const db = await sentLinks();
    atTheLock(db, () => {
      run(db, "INSERT INTO survey_responses (send_number, arrived_at, score) VALUES (?, ?, 9)", TARGET_SEND, SENT_AT.getTime());
    });

    expect(await intakeSurveyResponse(db, answer({ q1: "" }), { now: ARRIVED })).toEqual({ status: "answered" });
    expect(rows(db).responses.map((r) => r.sendNumber)).toEqual([TARGET_SEND]);
  });

  it("reads nothing while another process holds the write lock, and decides once it lets go", async () => {
    const dir = mkdtempSync(join(tmpdir(), "echoboard-survey-"));
    const path = join(dir, "data.db");
    const db = openDatabase(path, { create: true, journal: "wal" });
    const other = new Database(path);
    onTestFinished(() => {
      other.close();
      db.$client.close();
      rmSync(dir, { recursive: true, force: true });
    });
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    await sentLinks(RECOMMEND, db);
    db.$client.pragma("busy_timeout = 0");
    const noScore = answer({ q1: "" });

    other.exec("BEGIN IMMEDIATE");
    await expect(intakeSurveyResponse(db, noScore, { now: ARRIVED })).rejects.toMatchObject({ code: "SQLITE_BUSY" });
    expect(await intakeSurveyResponse(db, answer({ q1: "" }, "short"), { now: ARRIVED })).toEqual({ status: "not_found" });
    other.exec("ROLLBACK");

    expect(rows(db).responses).toEqual([]);
    expect(await intakeSurveyResponse(db, noScore, { now: ARRIVED })).toEqual({
      status: "invalid",
      errors: { q1: SCORE_MISSING },
    });
  });

  it.each<
    [name: string, surveyNumber: number, change: string, fields: Record<string, unknown>, followUpCaseNumber: number | null]
  >([
    [
      "a recommend 5, the setting moved to the satisfaction survey and the recommend low score to 4 after the send",
      RECOMMEND,
      `UPDATE survey_settings SET survey_number = ${SATISFACTION}, recommend_low = 4`,
      { q1: "5" },
      null,
    ],
    ["a recommend 3, sending turned off before the answer", RECOMMEND, "UPDATE survey_settings SET enabled = 0", { q1: "3" }, FOLLOW_UP_CASE],
    ["an ease 2, the ease low score lowered to 1", EASE, "UPDATE survey_settings SET ease_low = 1", { q3: "2" }, null],
    [
      "a satisfaction 2, the satisfaction low score lowered to 1",
      SATISFACTION,
      "UPDATE survey_settings SET satisfaction_low = 1",
      { q2: "2" },
      null,
    ],
  ])("scores %s by its own kind's low score", async (_name, surveyNumber, change, fields, followUpCaseNumber) => {
    const db = await sentLinks(surveyNumber);
    run(db, change);

    expect(await intakeSurveyResponse(db, answer(fields), { now: ARRIVED })).toEqual(saved(followUpCaseNumber));
  });

  it.each<[name: string, token: unknown]>([
    ["a token that is not text", 42],
    ["a token one character short", TARGET_TOKEN.slice(1)],
    ["a well-formed token no send holds", TARGET_TOKEN.toUpperCase()],
  ])("answers not_found for %s, saving nothing", async (_name, token) => {
    const db = await sentLinks();
    const before = rows(db);

    expect(await intakeSurveyResponse(db, answer({ q1: "2" }, token), { now: ARRIVED })).toEqual({ status: "not_found" });
    expect(rows(db)).toEqual(before);
  });
});
