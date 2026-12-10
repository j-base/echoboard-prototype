import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { describe, expect, it } from "vitest";
import { failureText } from "@/lib/failure-text";
import { LOW_SCORE_DEFAULTS } from "@/lib/survey-domain";
import type { Db } from "@/server/db/client";
import { createTestDb, MIGRATIONS_FOLDER } from "./helpers";

const count = (db: Db, table: string): number =>
  (db.$client.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

describe("the survey migration", () => {
  it("starts the three stock surveys with their wording and the follow-up survey off", () => {
    const db = createTestDb();

    const questions = db.$client
      .prepare(
        "SELECT s.number, s.kind, q.position, q.text, q.answer_type FROM surveys s JOIN survey_questions q ON q.survey_number = s.number ORDER BY s.number",
      )
      .all();
    expect(questions).toEqual([
      {
        number: 1,
        kind: "recommend",
        position: 1,
        text: "On a scale of zero to ten, how likely are you to recommend us to a friend or colleague?",
        answer_type: "scale_0_10",
      },
      {
        number: 2,
        kind: "satisfaction",
        position: 1,
        text: "How would you rate your satisfaction with our service?",
        answer_type: "scale_1_5",
      },
      {
        number: 3,
        kind: "ease",
        position: 1,
        text: "How easy was it for you to solve your issue?",
        answer_type: "scale_1_5",
      },
    ]);
    expect(db.$client.prepare("SELECT * FROM survey_settings").all()).toEqual([
      {
        id: 1,
        enabled: 0,
        survey_number: 1,
        recommend_low: LOW_SCORE_DEFAULTS.recommend,
        satisfaction_low: LOW_SCORE_DEFAULTS.satisfaction,
        ease_low: LOW_SCORE_DEFAULTS.ease,
      },
    ]);
  });

  it("fails at its first table when run again, so its rows are never added twice", () => {
    const db = createTestDb();
    db.$client
      .prepare("DELETE FROM __drizzle_migrations WHERE created_at = (SELECT max(created_at) FROM __drizzle_migrations)")
      .run();

    const failure = (() => {
      try {
        migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
      } catch (error: unknown) {
        return failureText(error);
      }
      return "no failure";
    })();
    expect(failure).toMatch(/^Failed to run the query 'CREATE TABLE `survey_answers`/);
    expect(failure).toContain("(cause: table `survey_answers` already exists)");
    expect(count(db, "surveys")).toBe(3);
    expect(count(db, "survey_questions")).toBe(3);
    expect(count(db, "survey_settings")).toBe(1);
  });
});
