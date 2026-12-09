import { eq } from "drizzle-orm";
import type { z } from "zod";
import { getClassifier } from "@/server/classifier";
import type { Classification, Classifier } from "@/server/classifier/types";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems } from "@/server/db/schema";
import { classificationSchema } from "@/server/intake/classification-schema";
import {
  FIELDS,
  submissionSchema,
  type Field,
  type Submission,
} from "@/server/intake/submission-schema";
import { decideAction, OPENS_CASE } from "@/server/rules/action-rules";

export type RawSubmission = Record<"submissionId" | Field, unknown>;
export type IntakeResult =
  | { status: "saved"; itemNumber: number; caseNumber: number | null; duplicate: boolean }
  | { status: "invalid"; errors: Partial<Record<Field, string>> }
  | { status: "already_sent" }
  | { status: "refused" };

type Decision = ReturnType<typeof decideAction>;
type Saved = { itemNumber: number; caseNumber: number | null } & Pick<Submission, Field>;

const REFUSED: IntakeResult = { status: "refused" };
const ALREADY_SENT: IntakeResult = { status: "already_sent" };
const FIELD_SET: ReadonlySet<PropertyKey> = new Set(FIELDS);

const isField = (key: PropertyKey | undefined): key is Field =>
  key !== undefined && FIELD_SET.has(key);

function fieldErrors(error: z.ZodError): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const { path, message } of error.issues) {
    const field = path[0];
    if (isField(field)) errors[field] ??= message;
  }
  return errors;
}

function findSaved(db: Pick<Db, "select">, submissionId: string): Saved | undefined {
  return db
    .select({
      itemNumber: feedbackItems.number,
      caseNumber: cases.number,
      message: feedbackItems.message,
      name: feedbackItems.customerName,
      email: feedbackItems.customerEmail,
      rating: feedbackItems.rating,
      channel: feedbackItems.channel,
    })
    .from(feedbackItems)
    .leftJoin(cases, eq(cases.itemNumber, feedbackItems.number))
    .where(eq(feedbackItems.submissionId, submissionId))
    .get();
}

// One submission saves at most one item, so a resend is answered with the item it saved; the same
// id with other details is different feedback that would otherwise be thanked and dropped.
function answerResend(saved: Saved, s: Submission): IntakeResult {
  if (!FIELDS.every((field) => saved[field] === s[field])) return ALREADY_SENT;
  return { status: "saved", itemNumber: saved.itemNumber, caseNumber: saved.caseNumber, duplicate: true };
}

// A rejected promise or an answer outside the closed sets refuses the submission, with no retry.
async function classify(classifier: Classifier, s: Submission): Promise<Classification | null> {
  let answer: unknown;
  try {
    answer = await classifier.classify({ message: s.message, rating: s.rating });
  } catch {
    return null;
  }
  const checked = classificationSchema.safeParse(answer);
  return checked.success ? checked.data : null;
}

function decide(labels: Classification): Decision | null {
  const values = {
    theme: labels.theme.value,
    sentiment: labels.sentiment.value,
    urgency: labels.urgency.value,
  };
  try {
    return decideAction(values);
  } catch {
    return null;
  }
}

function itemRow(
  s: Submission,
  labels: Classification,
  decision: Decision,
  arrivedAt: Date,
): typeof feedbackItems.$inferInsert {
  return {
    submissionId: s.submissionId,
    arrivedAt,
    message: s.message,
    customerName: s.name,
    customerEmail: s.email,
    rating: s.rating,
    channel: s.channel,
    theme: labels.theme.value,
    themeEvidence: labels.theme.evidence,
    sentiment: labels.sentiment.value,
    sentimentEvidence: labels.sentiment.evidence,
    urgency: labels.urgency.value,
    urgencyEvidence: labels.urgency.evidence,
    action: decision.action,
    actionRule: decision.rule,
    actionReason: decision.reason,
  };
}

// Synchronous, so the item and its case commit or roll back together with no await between them.
function save(
  db: Db,
  s: Submission,
  labels: Classification,
  decision: Decision,
  arrivedAt: Date,
): IntakeResult {
  return db.transaction((tx) => {
    const item: { number: number } | undefined = tx
      .insert(feedbackItems)
      .values(itemRow(s, labels, decision, arrivedAt))
      .onConflictDoNothing({ target: feedbackItems.submissionId })
      .returning({ number: feedbackItems.number })
      .get();
    if (!item) {
      // Another send under this submission id was saved while this one was being classified.
      const winner = findSaved(tx, s.submissionId);
      if (!winner) throw new Error(`submission ${s.submissionId} conflicted but no item holds it`);
      return answerResend(winner, s);
    }
    if (!OPENS_CASE.has(decision.action)) {
      return { status: "saved", itemNumber: item.number, caseNumber: null, duplicate: false };
    }
    const opened = tx
      .insert(cases)
      .values({ itemNumber: item.number })
      .returning({ number: cases.number })
      .get();
    return {
      status: "saved",
      itemNumber: item.number,
      caseNumber: opened.number,
      duplicate: false,
    };
  });
}

/**
 * Validates, catches a resend (refusing one whose details differ), classifies, checks the answer,
 * decides and saves, in that order.
 */
export async function intake(
  db: Db,
  raw: RawSubmission,
  opts: { classifier?: Classifier; now?: Date } = {},
): Promise<IntakeResult> {
  const parsed = submissionSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error) };
  const submission = parsed.data;

  const earlier = findSaved(db, submission.submissionId);
  if (earlier) return answerResend(earlier, submission);

  const labels = await classify(opts.classifier ?? getClassifier(), submission);
  if (!labels) return REFUSED;
  const decision = decide(labels);
  if (!decision) return REFUSED;

  return save(db, submission, labels, decision, opts.now ?? new Date());
}
