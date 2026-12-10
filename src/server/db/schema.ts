import { sql, type SQL } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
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
import type { Evidence } from "../classifier/types";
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
    themeEvidence: text("theme_evidence", { mode: "json" }).$type<Evidence>().notNull(),
    sentiment: text("sentiment", { enum: SENTIMENTS }).notNull(),
    sentimentEvidence: text("sentiment_evidence", { mode: "json" }).$type<Evidence>().notNull(),
    urgency: text("urgency", { enum: URGENCIES }).notNull(),
    urgencyEvidence: text("urgency_evidence", { mode: "json" }).$type<Evidence>().notNull(),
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
