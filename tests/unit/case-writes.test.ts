import { describe, expect, it } from "vitest";
import { CASE_STATUSES } from "@/lib/domain";
import type { Db } from "@/server/db/client";
import { setCaseOwner, setCaseStatus } from "@/server/db/case-writes";
import { cases, feedbackItems } from "@/server/db/schema";
import { intake } from "@/server/intake/intake";
import { createTestDb } from "./helpers";

const SUBMISSION = {
  message: "I was charged twice and need it fixed urgently",
  name: "Elif Kaya",
  email: "elif@example.com",
  rating: "1",
  channel: "",
};
const IDS = ["7d1e5c2a-9b4f-4e3d-8c2b-1a0f9e8d7c01", "7d1e5c2a-9b4f-4e3d-8c2b-1a0f9e8d7c02"];

/** Case 1, and case 2 beside it as a decoy, both made through intake. */
async function twoCases(): Promise<Db> {
  const db = createTestDb();
  for (const id of IDS) {
    const saved = await intake(db, { ...SUBMISSION, submissionId: id });
    expect(saved).toMatchObject({ status: "saved", caseNumber: expect.any(Number) });
  }
  return db;
}

const caseRow = (db: Db, n: number) => db.select().from(cases).all().find((c) => c.number === n);
const items = (db: Db) => db.select().from(feedbackItems).all();

describe("case writes", () => {
  it.each(CASE_STATUSES)("assigning a case at %s changes only its owner", async (status) => {
    const db = await twoCases();
    setCaseStatus(db, 1, status);
    const [itemsBefore, decoy] = [items(db), caseRow(db, 2)];

    expect(setCaseOwner(db, 1, "Maya Chen")).toBe("updated");
    expect(caseRow(db, 1)).toEqual({ number: 1, itemNumber: 1, status, owner: "Maya Chen" });
    expect(caseRow(db, 2)).toEqual(decoy);
    expect(items(db)).toEqual(itemsBefore);
  });

  it.each(CASE_STATUSES.flatMap((from) => CASE_STATUSES.map((to) => [from, to] as const)))(
    "moving an owned case from %s to %s changes only its status",
    async (from, to) => {
      const db = await twoCases();
      setCaseOwner(db, 1, "Ravi Menon");
      setCaseStatus(db, 1, from);
      const [itemsBefore, decoy] = [items(db), caseRow(db, 2)];

      expect(setCaseStatus(db, 1, to)).toBe("updated");
      expect(caseRow(db, 1)).toEqual({ number: 1, itemNumber: 1, status: to, owner: "Ravi Menon" });
      expect(caseRow(db, 2)).toEqual(decoy);
      expect(items(db)).toEqual(itemsBefore);
    },
  );

  it.each([
    ["an owner", (db: Db) => setCaseOwner(db, 3, "Jonas Berg")],
    ["a status", (db: Db) => setCaseStatus(db, 3, "resolved")],
  ])("answers not_found to %s for an unknown case and changes nothing", async (_name, write) => {
    const db = await twoCases();
    const before = { items: items(db), cases: db.select().from(cases).all() };

    expect(write(db)).toBe("not_found");
    expect({ items: items(db), cases: db.select().from(cases).all() }).toEqual(before);
  });
});
