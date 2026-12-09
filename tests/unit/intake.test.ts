import { describe, expect, it, vi } from "vitest";
import { KeywordClassifier } from "@/server/classifier/keyword-classifier";
import type { Classification, Classifier } from "@/server/classifier/types";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems } from "@/server/db/schema";
import { intake, type RawSubmission } from "@/server/intake/intake";
import type { Field } from "@/server/intake/submission-schema";
import { decideAction } from "@/server/rules/action-rules";
import { createTestDb } from "./helpers";

const SLOW_CLASSIFIER_MS = 200;
const EMAIL_DOMAIN = "@example.com";

const TOM: RawSubmission = {
  submissionId: "3b2f8c1e-5d4a-4f6b-9c7d-1e2f3a4b5c01",
  message: "I was charged twice for my order and need it fixed urgently",
  name: "Tom Okafor",
  email: "tom@example.com",
  rating: "1",
  channel: "web",
};
const LENA: RawSubmission = {
  submissionId: "3b2f8c1e-5d4a-4f6b-9c7d-1e2f3a4b5c02",
  message: "My order arrived early. Thank you!",
  name: "Lena Brandt",
  email: "lena@example.com",
  rating: "",
  channel: "",
};
const LATE_PARCEL: RawSubmission = {
  submissionId: "3b2f8c1e-5d4a-4f6b-9c7d-1e2f3a4b5c03",
  message: "My parcel is late and I am furious. I need it urgently.",
  name: "Noor Haddad",
  email: "noor@example.net",
  rating: "",
  channel: "",
};
const HELLO: RawSubmission = {
  submissionId: "3b2f8c1e-5d4a-4f6b-9c7d-1e2f3a4b5c04",
  message: "Just saying hello.",
  name: "Ivo Petrov",
  email: "ivo@example.org",
  rating: "",
  channel: "",
};

const MESSAGE_EMPTY = "Enter your message.";
const NAME_TOO_LONG = "Keep your name to 100 characters.";
const EMAIL_MESSAGE = "Enter an email address like name@example.com.";
const RATING_MESSAGE = "Choose a rating from 1 to 5, or none.";
const CHANNEL_MESSAGE = "Choose web, email, phone or chat, or none.";

const TOM_LABELS: Classification = {
  theme: { value: "billing", evidence: { kind: "keywords", keywords: ["charged"] } },
  sentiment: { value: "negative", evidence: { kind: "rating", rating: 1 } },
  urgency: { value: "high", evidence: { kind: "keywords", keywords: ["urgently"] } },
};
const LENA_LABELS: Classification = {
  theme: { value: "delivery", evidence: { kind: "keywords", keywords: ["arrived"] } },
  sentiment: { value: "positive", evidence: { kind: "keywords", keywords: ["thank you"] } },
  urgency: { value: "low", evidence: { kind: "default" } },
};

const answering = (labels: Classification): Classifier => ({ classify: async () => labels });

/** The label and decision columns an item gets for these labels. */
function storedLabels(labels: Classification) {
  const values = {
    theme: labels.theme.value,
    sentiment: labels.sentiment.value,
    urgency: labels.urgency.value,
  };
  const decision = decideAction(values);
  return {
    ...values,
    themeEvidence: labels.theme.evidence,
    sentimentEvidence: labels.sentiment.evidence,
    urgencyEvidence: labels.urgency.evidence,
    action: decision.action,
    actionRule: decision.rule,
    actionReason: decision.reason,
  };
}

const emailOfLength = (length: number) =>
  `${"e".repeat(length - EMAIL_DOMAIN.length)}${EMAIL_DOMAIN}`;

function tables(db: Db) {
  return { items: db.select().from(feedbackItems).all(), cases: db.select().from(cases).all() };
}

function keywordClassifier(delayMs = 0) {
  const keywords = new KeywordClassifier();
  const classify = vi.fn<Classifier["classify"]>(async (input) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return keywords.classify(input);
  });
  return { classify };
}

type FieldRow = [
  name: string,
  change: Partial<RawSubmission>,
  errors: Partial<Record<Field, string>> | null,
];

describe("intake", () => {
  it.each<FieldRow>([
    ["a message of 0 characters after trimming", { message: "   " }, { message: MESSAGE_EMPTY }],
    ["a message of 1 character", { message: " x " }, null],
    ["a message of 2,000 characters after trimming", { message: ` ${"x".repeat(2000)} ` }, null],
    [
      "a message of 2,001 characters",
      { message: "x".repeat(2001) },
      { message: "Keep your message to 2,000 characters." },
    ],
    ["an empty name", { name: "  " }, { name: "Enter your name." }],
    ["a name of 100 characters", { name: "n".repeat(100) }, null],
    ["a name of 101 characters", { name: "n".repeat(101) }, { name: NAME_TOO_LONG }],
    ["the email tom@example", { email: "tom@example" }, { email: EMAIL_MESSAGE }],
    ["an email of 254 characters", { email: emailOfLength(254) }, null],
    ["an email of 255 characters", { email: emailOfLength(255) }, { email: EMAIL_MESSAGE }],
    ["the rating 0", { rating: "0" }, { rating: RATING_MESSAGE }],
    ["the rating 6", { rating: "6" }, { rating: RATING_MESSAGE }],
    ["the rating 2.5", { rating: "2.5" }, { rating: RATING_MESSAGE }],
    ["the channel WEB", { channel: "WEB" }, null],
    ["the channel fax", { channel: "fax" }, { channel: CHANNEL_MESSAGE }],
    ["an uppercase-hex submission id", { submissionId: "3B2F8C1E-5D4A-4F6B-9C7D-1E2F3A4B5C04" }, {}],
    ["a submission id not shaped as a UUID", { submissionId: "3b2f8c1e5d4a4f6b9c7d" }, {}],
  ])("answers %s by the field table, saving nothing on a refusal", async (_name, change, errors) => {
    const db = createTestDb();

    const result = await intake(db, { ...HELLO, ...change });

    if (errors) {
      expect(result).toEqual({ status: "invalid", errors });
      expect(tables(db)).toEqual({ items: [], cases: [] });
    } else {
      expect(result).toEqual({ status: "saved", itemNumber: 1, caseNumber: null, duplicate: false });
      expect(tables(db).items).toHaveLength(1);
    }
  });

  it("counts a CR LF line break as one character and stores it as LF", async () => {
    const db = createTestDb();
    const sent = `${"a".repeat(995)}${"\r\n".repeat(10)}${"b".repeat(995)}`;

    const result = await intake(db, { ...HELLO, message: sent });

    expect(result).toEqual({ status: "saved", itemNumber: 1, caseNumber: null, duplicate: false });
    expect(tables(db).items[0].message).toBe(`${"a".repeat(995)}${"\n".repeat(10)}${"b".repeat(995)}`);
  });

  it("stores trimmed fields, the channel lowercased, the rating or none, labels and rule", async () => {
    const db = createTestDb();
    const now = new Date(2026, 10, 3, 9, 30);
    const padded = { name: " Tom Okafor ", email: " tom@example.com ", channel: " WEB " };

    const tom = { ...TOM, ...padded, message: `  ${TOM.message}  ` };
    await intake(db, tom, { now, classifier: answering(TOM_LABELS) });
    await intake(db, LENA, { now, classifier: answering(LENA_LABELS) });

    expect(db.select().from(feedbackItems).all()).toEqual([
      {
        number: 1,
        submissionId: TOM.submissionId,
        arrivedAt: now,
        message: TOM.message,
        customerName: "Tom Okafor",
        customerEmail: "tom@example.com",
        rating: 1,
        channel: "web",
        ...storedLabels(TOM_LABELS),
      },
      {
        number: 2,
        submissionId: LENA.submissionId,
        arrivedAt: now,
        message: LENA.message,
        customerName: "Lena Brandt",
        customerEmail: "lena@example.com",
        rating: null,
        channel: null,
        ...storedLabels(LENA_LABELS),
      },
    ]);
  });

  it("opens a new unowned case for an escalation and a case action only", async () => {
    const db = createTestDb();

    const results = [];
    for (const raw of [TOM, LATE_PARCEL, LENA, HELLO]) results.push(await intake(db, raw));

    expect(results.map((r) => r.status === "saved" && r.caseNumber)).toEqual([1, 2, null, null]);
    const decided = { action: feedbackItems.action, rule: feedbackItems.actionRule };
    expect(db.select(decided).from(feedbackItems).all()).toEqual([
      { action: "escalate", rule: 1 },
      { action: "open_case", rule: 2 },
      { action: "thank_you", rule: 5 },
      { action: "no_action", rule: 6 },
    ]);
    expect(tables(db).cases).toEqual([
      { number: 1, itemNumber: 1, status: "new", owner: null },
      { number: 2, itemNumber: 2, status: "new", owner: null },
    ]);
  });

  it("saves no item when its case cannot be saved, keeping earlier rows", async () => {
    const db = createTestDb();
    await intake(db, LENA);
    db.$client.exec(
      "CREATE TRIGGER test_refuse_cases BEFORE INSERT ON cases " +
        "BEGIN SELECT RAISE(ABORT, 'case refused by the test'); END",
    );
    const before = tables(db);

    await expect(intake(db, TOM)).rejects.toThrow("case refused by the test");
    expect(tables(db)).toEqual(before);
    expect(before.items).toHaveLength(1);
  });

  it("answers a submission sent twice in turn with its first save, classifying once", async () => {
    const db = createTestDb();
    await intake(db, LENA);
    const classifier = keywordClassifier();

    const first = await intake(db, TOM, { classifier });
    const second = await intake(db, TOM, { classifier });

    expect(first).toEqual({ status: "saved", itemNumber: 2, caseNumber: 1, duplicate: false });
    expect(second).toEqual({ ...first, duplicate: true });
    expect(classifier.classify).toHaveBeenCalledTimes(1);
    expect(classifier.classify).toHaveBeenCalledWith({ message: TOM.message, rating: 1 });
    expect(tables(db).items).toHaveLength(2);
  });

  it("saves one item and one case for a submission sent twice at once", async () => {
    const db = createTestDb();
    await intake(db, LATE_PARCEL);
    const classifier = keywordClassifier(SLOW_CLASSIFIER_MS);

    const results = await Promise.all([
      intake(db, TOM, { classifier }),
      intake(db, TOM, { classifier }),
    ]);

    const saved = { status: "saved", itemNumber: 2, caseNumber: 2 };
    expect(classifier.classify).toHaveBeenCalledTimes(2);
    expect(results).toContainEqual({ ...saved, duplicate: false });
    expect(results).toContainEqual({ ...saved, duplicate: true });
    expect(tables(db).items).toHaveLength(2);
    expect(tables(db).cases).toHaveLength(2);
  });

  it("answers a resend whose details match once the form's spaces and capitals are dropped with the first save", async () => {
    const db = createTestDb();
    const first = await intake(db, TOM, { classifier: answering(TOM_LABELS) });
    const classifier = keywordClassifier();
    const resend = { ...TOM, message: ` ${String(TOM.message)}\r\n`, name: " Tom Okafor ", rating: " 1 ", channel: "WEB" };

    expect(await intake(db, resend, { classifier })).toEqual({ ...first, duplicate: true });
    expect(classifier.classify).not.toHaveBeenCalled();
    expect(tables(db).items).toHaveLength(1);
  });

  it("answers an exact resend of a message holding a NUL character with the first save", async () => {
    const db = createTestDb();
    const sent = { ...TOM, message: "a\u0000b" };
    const first = await intake(db, sent, { classifier: answering(TOM_LABELS) });

    expect(await intake(db, sent, { classifier: answering(TOM_LABELS) })).toEqual({ ...first, duplicate: true });
    expect(tables(db).items.map((item) => item.message)).toEqual([sent.message]);
  });

  it.each<[field: string, change: Partial<RawSubmission>]>([
    ["message", { message: "The lid was missing as well." }],
    ["name", { name: "Thomas Okafor" }],
    ["email", { email: "tom@example.org" }],
    ["rating", { rating: "2" }],
    ["rating, left unset", { rating: "" }],
    ["channel", { channel: "email" }],
  ])("refuses a used submission id sent with a different %s, classifying and saving nothing", async (_field, change) => {
    const db = createTestDb();
    await intake(db, TOM, { classifier: answering(TOM_LABELS) });
    const before = tables(db);
    const classifier = keywordClassifier();

    expect(await intake(db, { ...TOM, ...change }, { classifier })).toEqual({ status: "already_sent" });
    expect(classifier.classify).not.toHaveBeenCalled();
    expect(tables(db)).toEqual(before);
  });

  it("saves only the first of one submission id sent at once with two different messages, refusing the other", async () => {
    const db = createTestDb();
    const classifier = keywordClassifier(SLOW_CLASSIFIER_MS);
    const other = { ...TOM, message: "The lid was missing as well." };

    const results = await Promise.all([intake(db, TOM, { classifier }), intake(db, other, { classifier })]);

    expect(results).toEqual([
      { status: "saved", itemNumber: 1, caseNumber: 1, duplicate: false },
      { status: "already_sent" },
    ]);
    expect(classifier.classify).toHaveBeenCalledTimes(2);
    expect(tables(db).items.map((item) => item.message)).toEqual([TOM.message]);
    expect(tables(db).cases).toHaveLength(1);
  });

  const NO_WORDS = { kind: "keywords", keywords: [] };
  it.each<[name: string, answer: () => Promise<unknown>]>([
    [
      "a theme outside the set",
      async () => ({ ...TOM_LABELS, theme: { value: "shipping", evidence: { kind: "default" } } }),
    ],
    [
      "keyword evidence with no words",
      async () => ({ ...TOM_LABELS, theme: { value: "billing", evidence: NO_WORDS } }),
    ],
    [
      "a rejected promise",
      async () => {
        throw new Error("classifier unavailable");
      },
    ],
  ])("refuses an answer giving %s, asking once and saving nothing", async (_name, answer) => {
    const db = createTestDb();
    // A remote classifier can break its own type; intake checks the answer whatever the type says.
    const classify = vi.fn(answer as Classifier["classify"]);

    expect(await intake(db, TOM, { classifier: { classify } })).toEqual({ status: "refused" });
    expect(classify).toHaveBeenCalledTimes(1);
    expect(tables(db)).toEqual({ items: [], cases: [] });
  });
});
