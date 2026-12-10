import { asc, eq } from "drizzle-orm";
import type { Channel, Theme } from "@/lib/domain";
import { scoreOf } from "@/lib/survey-score";
import {
  LOW_SCORE_RANGES,
  STOCK_KINDS,
  STOCK_NOUNS,
  type PublicQuestion,
  type StockKind,
  type SurveyKind,
} from "@/lib/survey-domain";
import { getClassifier } from "@/server/classifier";
import type { Classifier, ItemLabels } from "@/server/classifier/types";
import type { Db } from "@/server/db/client";
import {
  cases,
  feedbackItems,
  surveyAnswers,
  surveyOptions,
  surveyQuestions,
  surveyResponses,
  surveys,
  surveySends,
  surveySettings,
} from "@/server/db/schema";
import { answerSchema, type ParsedAnswers } from "@/server/intake/answer-schema";
import { closeLoop } from "@/server/intake/close-loop";
import { classifyMessage, decide, fieldErrors, labelColumns, type Decision } from "@/server/intake/intake";
import { OPENS_CASE } from "@/server/rules/action-rules";
import { SURVEY_TOKEN_FORM } from "@/server/surveys/survey-token";

export type RawSurveyAnswer = { token: unknown; fields: Record<string, unknown> };
export type SurveyIntakeResult =
  | { status: "saved"; responseNumber: number; followUpCaseNumber: number | null }
  | { status: "answered" }
  | { status: "invalid"; errors: Partial<Record<string, string>> }
  | { status: "not_found" }
  | { status: "refused" };

type Tx = Pick<Db, "select">;
type LowScore = { kind: StockKind; low: number };
type SendForAnswer = {
  sendNumber: number;
  kind: SurveyKind;
  questions: PublicQuestion[];
  pointsByOption: Map<number, number>;
  caseNumber: number;
  theme: Theme;
  customer: { name: string; email: string; channel: Channel | null };
  answered: boolean;
};
type Arrived = {
  status: "arrived";
  send: SendForAnswer;
  now: Date;
  parsed: ParsedAnswers;
  score: number;
  lowScore: LowScore | null;
};
type FollowUp = { message: string; labels: ItemLabels; decision: Decision };

const NOT_FOUND: SurveyIntakeResult = { status: "not_found" };
const ANSWERED: SurveyIntakeResult = { status: "answered" };
const REFUSED: SurveyIntakeResult = { status: "refused" };

const LOW_COLUMNS = {
  recommend: "recommendLow",
  satisfaction: "satisfactionLow",
  ease: "easeLow",
} as const satisfies Readonly<Record<StockKind, keyof typeof surveySettings.$inferSelect>>;

const isStockKind = (kind: string): kind is StockKind => (STOCK_KINDS as readonly string[]).includes(kind);
const isQuestionKey = (key: PropertyKey | undefined): key is string => typeof key === "string";

/** The comment when there is one, else a line naming the score, so the classifier always has a message. */
export function followUpMessage(kind: StockKind, score: number, comment: string | null): string {
  if (comment !== null) return comment;
  return `Scored ${score} out of ${LOW_SCORE_RANGES[kind].high} on the ${STOCK_NOUNS[kind]} survey, with no comment.`;
}

function questionsOf(tx: Tx, surveyNumber: number): Pick<SendForAnswer, "questions" | "pointsByOption"> {
  const options = tx
    .select({
      questionNumber: surveyOptions.questionNumber,
      number: surveyOptions.number,
      text: surveyOptions.text,
      points: surveyOptions.points,
    })
    .from(surveyOptions)
    .innerJoin(surveyQuestions, eq(surveyQuestions.number, surveyOptions.questionNumber))
    .where(eq(surveyQuestions.surveyNumber, surveyNumber))
    .orderBy(asc(surveyOptions.position))
    .all();
  const questions = tx
    .select({
      number: surveyQuestions.number,
      text: surveyQuestions.text,
      answerType: surveyQuestions.answerType,
      kind: surveys.kind,
    })
    .from(surveyQuestions)
    .innerJoin(surveys, eq(surveys.number, surveyQuestions.surveyNumber))
    .where(eq(surveyQuestions.surveyNumber, surveyNumber))
    .orderBy(asc(surveyQuestions.position))
    .all()
    .map((question) => ({
      ...question,
      options: options
        .filter((option) => option.questionNumber === question.number)
        .map((option) => ({ number: option.number, text: option.text })),
    }));
  return { questions, pointsByOption: new Map(options.map((option) => [option.number, option.points])) };
}

function hasResponse(tx: Tx, sendNumber: number): boolean {
  const response = tx
    .select({ number: surveyResponses.number })
    .from(surveyResponses)
    .where(eq(surveyResponses.sendNumber, sendNumber))
    .get();
  return response !== undefined;
}

// Only a send made on a resolve has a token, so the joins to its case and the case's item always find a row.
function findSendForAnswer(tx: Tx, token: string): SendForAnswer | null {
  const send = tx
    .select({
      sendNumber: surveySends.number,
      surveyNumber: surveySends.surveyNumber,
      kind: surveys.kind,
      caseNumber: cases.number,
      theme: feedbackItems.theme,
      name: surveySends.customerName,
      email: surveySends.customerEmail,
      channel: surveySends.channel,
    })
    .from(surveySends)
    .innerJoin(surveys, eq(surveys.number, surveySends.surveyNumber))
    .innerJoin(cases, eq(cases.number, surveySends.caseNumber))
    .innerJoin(feedbackItems, eq(feedbackItems.number, cases.itemNumber))
    .where(eq(surveySends.token, token))
    .get();
  if (send === undefined) return null;
  return {
    sendNumber: send.sendNumber,
    kind: send.kind,
    ...questionsOf(tx, send.surveyNumber),
    caseNumber: send.caseNumber,
    theme: send.theme,
    customer: { name: send.name, email: send.email, channel: send.channel },
    answered: hasResponse(tx, send.sendNumber),
  };
}

// Turning sending off keeps the low scores, so a link already sent is still judged by them. A custom survey has no low
// score, and neither does an unknown kind or a missing setting row: no follow-up.
function lowFor(tx: Tx, kind: SurveyKind): LowScore | null {
  if (!isStockKind(kind)) return null;
  const setting = tx.select().from(surveySettings).get();
  if (setting === undefined) return null;
  return { kind, low: setting[LOW_COLUMNS[kind]] };
}

/**
 * Everything decided before the classifier, under one immediate lock with `now` taken first: a setting or response
 * another process commits lands wholly before the arrival, and is seen, or wholly after the decision, and is not.
 */
function arrive(
  db: Db,
  token: string,
  fields: Record<string, unknown>,
  now: Date | undefined,
): Arrived | SurveyIntakeResult {
  return db.transaction(
    (tx): Arrived | SurveyIntakeResult => {
      const arrivedAt = now ?? new Date();
      const send = findSendForAnswer(tx, token);
      if (send === null) return NOT_FOUND;
      const rule = lowFor(tx, send.kind);
      if (send.answered) return ANSWERED;
      const parsed = answerSchema(send.questions).safeParse(fields);
      if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error, isQuestionKey) };
      const score = scoreOf(send.kind, parsed.data.answers, send.pointsByOption);
      const lowScore = rule !== null && score <= rule.low ? rule : null;
      return { status: "arrived", send, now: arrivedAt, parsed: parsed.data, score, lowScore };
    },
    { behavior: "immediate" },
  );
}

// A refusal is the thank-you when another answer to the link was saved while this one was classified.
function answeredOrRefused(db: Db, sendNumber: number): SurveyIntakeResult {
  return hasResponse(db, sendNumber) ? ANSWERED : REFUSED;
}

function followUpItem(a: Arrived, { message, labels, decision }: FollowUp): typeof feedbackItems.$inferInsert {
  return {
    // No form can send this id: the form's submission id must be a lowercase UUID.
    submissionId: `survey-send-${a.send.sendNumber}`,
    arrivedAt: a.now,
    message,
    customerName: a.send.customer.name,
    customerEmail: a.send.customer.email,
    rating: null,
    channel: a.send.customer.channel,
    ...labelColumns(labels, decision),
  };
}

/**
 * Synchronous, so the response, its answers, any follow-up item and case, and the link to the item commit or roll back
 * together. The response goes first: the send's unique response is what a second answer to the link loses on.
 */
function save(db: Db, a: Arrived, followUp: FollowUp | null): SurveyIntakeResult {
  return db.transaction((tx) => {
    const response = tx
      .insert(surveyResponses)
      .values({ sendNumber: a.send.sendNumber, arrivedAt: a.now, score: a.score, comment: a.parsed.comment })
      .onConflictDoNothing({ target: surveyResponses.sendNumber })
      .returning({ number: surveyResponses.number })
      .get();
    if (response === undefined) return ANSWERED;
    tx.insert(surveyAnswers)
      .values(a.parsed.answers.map((row) => ({ responseNumber: response.number, ...row })))
      .run();
    if (followUp === null) return { status: "saved", responseNumber: response.number, followUpCaseNumber: null };
    const item = tx
      .insert(feedbackItems)
      .values(followUpItem(a, followUp))
      .returning({ number: feedbackItems.number })
      .get();
    const opened = OPENS_CASE.has(followUp.decision.action)
      ? tx.insert(cases).values({ itemNumber: item.number }).returning({ number: cases.number }).get()
      : null;
    tx.update(surveyResponses)
      .set({ followUpItemNumber: item.number })
      .where(eq(surveyResponses.number, response.number))
      .run();
    const followUpCaseNumber = opened === null ? null : opened.number;
    return { status: "saved", responseNumber: response.number, followUpCaseNumber };
  });
}

/**
 * Checks the link, the answers and the low score in force on arrival; a low score is classified, outside any lock,
 * and labelled from the score; then the response and any follow-up are saved once per link.
 */
export async function intakeSurveyResponse(
  db: Db,
  raw: RawSurveyAnswer,
  opts: { classifier?: Classifier; now?: Date } = {},
): Promise<SurveyIntakeResult> {
  if (typeof raw.token !== "string" || !SURVEY_TOKEN_FORM.test(raw.token)) return NOT_FOUND;
  const arrived = arrive(db, raw.token, raw.fields, opts.now);
  if (arrived.status !== "arrived") return arrived;
  const { send, lowScore } = arrived;
  if (lowScore === null) return save(db, arrived, null);

  const message = followUpMessage(lowScore.kind, arrived.score, arrived.parsed.comment);
  const labels = await classifyMessage(opts.classifier ?? getClassifier(), { message, rating: null });
  if (labels === null) return answeredOrRefused(db, send.sendNumber);
  const adjusted = closeLoop(labels, arrived.score, { caseNumber: send.caseNumber, theme: send.theme });
  const decision = decide(adjusted);
  if (decision === null) return answeredOrRefused(db, send.sendNumber);
  return save(db, arrived, { message, labels: adjusted, decision });
}
