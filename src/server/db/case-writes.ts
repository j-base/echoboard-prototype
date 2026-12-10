import { eq } from "drizzle-orm";
import type { RunResult } from "better-sqlite3";
import type { CaseStatus, StaffName } from "@/lib/domain";
import type { Db } from "@/server/db/client";
import { cases } from "@/server/db/schema";

type CaseWrite = "updated" | "not_found";

// SQLite counts a matched row as changed even when it keeps its value: a repeat write is "updated".
const outcome = ({ changes }: RunResult): CaseWrite => (changes === 0 ? "not_found" : "updated");

// Each write sets one column with no read first, so owner and status changes never undo each other.
export function setCaseOwner(db: Db, caseNumber: number, owner: StaffName): CaseWrite {
  return outcome(db.update(cases).set({ owner }).where(eq(cases.number, caseNumber)).run());
}

// Takes only update, so a transaction can pass itself in.
export function setCaseStatus(db: Pick<Db, "update">, caseNumber: number, status: CaseStatus): CaseWrite {
  return outcome(db.update(cases).set({ status }).where(eq(cases.number, caseNumber)).run());
}
