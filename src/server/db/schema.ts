import { sql, type SQL } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import {
  ACTIONS,
  CASE_STATUSES,
  CHANNELS,
  HIGHEST_RATING,
  LOWEST_RATING,
  SENTIMENTS,
  STAFF,
  THEMES,
  URGENCIES,
} from "../../lib/domain";
import { ANSWER_TYPES, LOW_SCORE_RANGES, MAX_POINTS, MIN_POINTS, SURVEY_KINDS } from "../../lib/survey-domain";
import type { ItemEvidence } from "../classifier/types";
import { ACTION_RULES } from "../rules/action-rules";

/** SQL `col IN (...)` built from code constants only, never from input. */
const oneOf = (col: string, values: readonly string[]): SQL =>
  sql.raw(`${col} IN (${values.map((v) => `'${v.replaceAll("'", "''")}'`).join(", ")})`);

export const feedbackItems = sqliteTable(
  "feedback_items",
  {
    number: integer("number").primaryKey(),
    submissionId: text("submission_id").notNull().unique(),
    arrivedAt: integer("arrived_at", { mode: "timestamp_ms" }).notNull(),
    message: text("message").notNull(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    rating: integer("rating"),
    channel: text("channel", { enum: CHANNELS }),
    theme: text("theme", { enum: THEMES }).notNull(),
    themeEvidence: text("theme_evidence", { mode: "json" }).$type<ItemEvidence>().notNull(),
    sentiment: text("sentiment", { enum: SENTIMENTS }).notNull(),
    sentimentEvidence: text("sentiment_evidence", { mode: "json" }).$type<ItemEvidence>().notNull(),
    urgency: text("urgency", { enum: URGENCIES }).notNull(),
    urgencyEvidence: text("urgency_evidence", { mode: "json" }).$type<ItemEvidence>().notNull(),
    action: text("action", { enum: ACTIONS }).notNull(),
    actionRule: integer("action_rule").notNull(),
    actionReason: text("action_reason").notNull(),
  },
  (t) => [
    index("feedback_items_arrived_idx").on(t.arrivedAt, t.number),
    check(
      "feedback_items_rating_ck",
      sql.raw(`rating IS NULL OR rating BETWEEN ${LOWEST_RATING} AND ${HIGHEST_RATING}`),
    ),
    check("feedback_items_channel_ck", sql`channel IS NULL OR ${oneOf("channel", CHANNELS)}`),
    check("feedback_items_theme_ck", oneOf("theme", THEMES)),
    check("feedback_items_sentiment_ck", oneOf("sentiment", SENTIMENTS)),
    check("feedback_items_urgency_ck", oneOf("urgency", URGENCIES)),
    check("feedback_items_action_ck", oneOf("action", ACTIONS)),
    check("feedback_items_rule_ck", sql.raw(`action_rule BETWEEN 1 AND ${ACTION_RULES.length}`)),
  ],
);

export const cases = sqliteTable(
  "cases",
  {
    number: integer("number").primaryKey(),
    itemNumber: integer("item_number")
      .notNull()
      .unique()
      .references(() => feedbackItems.number),
    status: text("status", { enum: CASE_STATUSES }).notNull().default("new"),
    owner: text("owner", { enum: STAFF }),
  },
  () => [
    check("cases_status_ck", oneOf("status", CASE_STATUSES)),
    check("cases_owner_ck", sql`owner IS NULL OR ${oneOf("owner", STAFF)}`),
  ],
);

export const sessions = sqliteTable("sessions", {
  // SHA-256 hex of the session id, so the table never holds a usable token.
  tokenHash: text("token_hash").primaryKey(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// seedComplete is written last when a data file is made, so its absence marks an unfinished file.
export const META_KEYS = {
  sessionSecret: "session_secret",
  seedComplete: "seed_complete",
} as const;

// Any number of custom surveys, but one stock survey of each kind, which code finds by kind.
export const surveys = sqliteTable(
  "surveys",
  {
    number: integer("number").primaryKey(),
    name: text("name").notNull(),
    kind: text("kind", { enum: SURVEY_KINDS }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("surveys_kind_ck", oneOf("kind", SURVEY_KINDS)),
    uniqueIndex("surveys_stock_kind_uq").on(t.kind).where(sql`kind <> 'custom'`),
  ],
);

export const surveyQuestions = sqliteTable(
  "survey_questions",
  {
    number: integer("number").primaryKey(),
    surveyNumber: integer("survey_number")
      .notNull()
      .references(() => surveys.number),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    answerType: text("answer_type", { enum: ANSWER_TYPES }).notNull(),
  },
  (t) => [
    unique("survey_questions_position_uq").on(t.surveyNumber, t.position),
    check("survey_questions_answer_type_ck", oneOf("answer_type", ANSWER_TYPES)),
  ],
);

export const surveyOptions = sqliteTable(
  "survey_options",
  {
    number: integer("number").primaryKey(),
    questionNumber: integer("question_number")
      .notNull()
      .references(() => surveyQuestions.number),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    points: integer("points").notNull(),
  },
  (t) => [
    unique("survey_options_position_uq").on(t.questionNumber, t.position),
    check("survey_options_points_ck", sql.raw(`points BETWEEN ${MIN_POINTS} AND ${MAX_POINTS}`)),
  ],
);

const lowScoreCheck = (column: string, range: { low: number; high: number }): SQL =>
  sql.raw(`${column} BETWEEN ${range.low} AND ${range.high}`);

/** The follow-up survey setting: one row, id 1, made by the survey migration. */
export const surveySettings = sqliteTable(
  "survey_settings",
  {
    id: integer("id").primaryKey(),
    enabled: integer("enabled", { mode: "boolean" }).notNull(),
    surveyNumber: integer("survey_number")
      .notNull()
      .references(() => surveys.number),
    recommendLow: integer("recommend_low").notNull(),
    satisfactionLow: integer("satisfaction_low").notNull(),
    easeLow: integer("ease_low").notNull(),
  },
  () => [
    check("survey_settings_one_row_ck", sql`id = 1`),
    check("survey_settings_recommend_low_ck", lowScoreCheck("recommend_low", LOW_SCORE_RANGES.recommend)),
    check("survey_settings_satisfaction_low_ck", lowScoreCheck("satisfaction_low", LOW_SCORE_RANGES.satisfaction)),
    check("survey_settings_ease_low_ck", lowScoreCheck("ease_low", LOW_SCORE_RANGES.ease)),
  ],
);

// A send made on a resolve has both a case and a link token; a seeded send has neither.
export const surveySends = sqliteTable(
  "survey_sends",
  {
    number: integer("number").primaryKey(),
    surveyNumber: integer("survey_number")
      .notNull()
      .references(() => surveys.number),
    caseNumber: integer("case_number")
      .unique()
      .references(() => cases.number),
    token: text("token").unique(),
    sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    channel: text("channel", { enum: CHANNELS }),
  },
  (t) => [
    index("survey_sends_sent_idx").on(t.sentAt, t.number),
    index("survey_sends_survey_idx").on(t.surveyNumber),
    check("survey_sends_channel_ck", sql`channel IS NULL OR ${oneOf("channel", CHANNELS)}`),
    check("survey_sends_link_ck", sql`(case_number IS NULL) = (token IS NULL)`),
  ],
);

// The unique send number is what keeps a second answer to one link from saving, whatever the race.
export const surveyResponses = sqliteTable(
  "survey_responses",
  {
    number: integer("number").primaryKey(),
    sendNumber: integer("send_number")
      .notNull()
      .unique()
      .references(() => surveySends.number),
    arrivedAt: integer("arrived_at", { mode: "timestamp_ms" }).notNull(),
    score: integer("score").notNull(),
    comment: text("comment"),
    followUpItemNumber: integer("follow_up_item_number")
      .unique()
      .references(() => feedbackItems.number),
  },
  (t) => [index("survey_responses_arrived_idx").on(t.arrivedAt, t.number)],
);

export const surveyAnswers = sqliteTable(
  "survey_answers",
  {
    responseNumber: integer("response_number")
      .notNull()
      .references(() => surveyResponses.number),
    questionNumber: integer("question_number")
      .notNull()
      .references(() => surveyQuestions.number),
    rating: integer("rating"),
    optionNumber: integer("option_number").references(() => surveyOptions.number),
    text: text("text"),
  },
  (t) => [primaryKey({ columns: [t.responseNumber, t.questionNumber] })],
);
