import { z } from "zod";
import { MAX_MESSAGE_LENGTH } from "@/lib/domain";
import { parseRouteNumber } from "@/lib/format";
import {
  MAX_LONG_ANSWER_LENGTH,
  MAX_SHORT_ANSWER_LENGTH,
  type AnswerRow,
  type AnswerType,
  type PublicQuestion,
} from "@/lib/survey-domain";
import { foldLineBreaks, missingAsEmpty } from "@/server/intake/submission-schema";

export type ParsedAnswers = { answers: AnswerRow[]; comment: string | null };

type QuestionField = `q${number}`;
type Answer = Omit<AnswerRow, "questionNumber">;

const COUNT = new Intl.NumberFormat("en-US");
const SCORE_MISSING = "Choose a score.";
const CHOICE_MISSING = "Choose an answer.";
const SHORT_TOO_LONG = `Keep your answer to ${COUNT.format(MAX_SHORT_ANSWER_LENGTH)} characters.`;
const LONG_TOO_LONG = `Keep your answer to ${COUNT.format(MAX_LONG_ANSWER_LENGTH)} characters.`;
const COMMENT_TOO_LONG = `Keep your comment to ${COUNT.format(MAX_MESSAGE_LENGTH)} characters.`;

const ZERO_TO_TEN = /^(10|[0-9])$/;
const ONE_TO_FIVE = /^[1-5]$/;
const NO_ANSWER: Answer = { rating: null, optionNumber: null, text: null };

const fieldOf = (questionNumber: number): QuestionField => `q${questionNumber}`;
const emptyAsNull = (value: string): string | null => (value === "" ? null : value);
const folded = (value: unknown) => foldLineBreaks(missingAsEmpty(value));

const rating = (form: RegExp) =>
  z
    .preprocess(missingAsEmpty, z.string({ error: SCORE_MISSING }).regex(form, SCORE_MISSING))
    .transform((value): Answer => ({ ...NO_ANSWER, rating: Number(value) }));

// Only a number naming one of this question's own options is an answer to it.
function choice(question: PublicQuestion) {
  const owned = new Set(question.options.map((option) => option.number));
  return z
    .preprocess(missingAsEmpty, z.string({ error: CHOICE_MISSING }))
    .transform((value, ctx): Answer => {
      const optionNumber = parseRouteNumber(value);
      if (optionNumber === null || !owned.has(optionNumber)) {
        ctx.addIssue({ code: "custom", message: CHOICE_MISSING });
        return z.NEVER;
      }
      return { ...NO_ANSWER, optionNumber };
    });
}

const text = (prepare: (value: unknown) => unknown, max: number, tooLong: string) =>
  z.preprocess(prepare, z.string({ error: tooLong }).trim().max(max, tooLong)).transform(emptyAsNull);

const shortText = text(missingAsEmpty, MAX_SHORT_ANSWER_LENGTH, SHORT_TOO_LONG).transform(
  (value): Answer => ({ ...NO_ANSWER, text: value }),
);
const longText = text(folded, MAX_LONG_ANSWER_LENGTH, LONG_TOO_LONG).transform(
  (value): Answer => ({ ...NO_ANSWER, text: value }),
);
// A comment of only white space is no comment.
const comment = text(folded, MAX_MESSAGE_LENGTH, COMMENT_TOO_LONG);

const ANSWER_FIELDS: Readonly<Record<AnswerType, (question: PublicQuestion) => z.ZodType<Answer>>> = {
  scale_0_10: () => rating(ZERO_TO_TEN),
  scale_1_5: () => rating(ONE_TO_FIVE),
  single_choice: choice,
  short_answer: () => shortText,
  long_answer: () => longText,
};

/**
 * One field per question, `q{number}`, plus `comment`; a missing field reads as "" and a field the survey does not
 * ask for is dropped. Answers come back in the questions' order.
 */
export function answerSchema(questions: readonly PublicQuestion[]): z.ZodType<ParsedAnswers> {
  const fields: Record<QuestionField, z.ZodType<Answer>> = Object.fromEntries(
    questions.map((question) => [fieldOf(question.number), ANSWER_FIELDS[question.answerType](question)]),
  );
  return z.object(fields).extend({ comment }).transform((parsed) => ({
    answers: questions.map((question) => ({ questionNumber: question.number, ...parsed[fieldOf(question.number)] })),
    comment: parsed.comment,
  }));
}
