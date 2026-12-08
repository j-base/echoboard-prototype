import { desc, eq } from "drizzle-orm";
import type { Action, CaseStatus, StaffName, Theme } from "@/lib/domain";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems } from "@/server/db/schema";
import { itemContent, type ItemContent } from "@/server/queries/worklist";

export type CaseRow = {
  number: number;
  theme: Theme;
  escalated: boolean;
  status: CaseStatus;
  owner: StaffName | null;
  arrivedAt: Date;
};

export type CaseDetail = {
  number: number;
  itemNumber: number;
  status: CaseStatus;
  owner: StaffName | null;
  escalated: boolean;
} & ItemContent;

const isEscalation = (action: Action): boolean => action === "escalate";

export function listCases(db: Db): CaseRow[] {
  const rows = db
    .select({
      number: cases.number,
      theme: feedbackItems.theme,
      action: feedbackItems.action,
      status: cases.status,
      owner: cases.owner,
      arrivedAt: feedbackItems.arrivedAt,
    })
    .from(cases)
    .innerJoin(feedbackItems, eq(feedbackItems.number, cases.itemNumber))
    .orderBy(desc(feedbackItems.arrivedAt), desc(cases.number))
    .all();
  return rows.map(({ action, ...row }) => ({ ...row, escalated: isEscalation(action) }));
}

export function getCase(db: Db, n: number): CaseDetail | null {
  const found = db
    .select({
      number: cases.number,
      itemNumber: cases.itemNumber,
      status: cases.status,
      owner: cases.owner,
      ...itemContent,
    })
    .from(cases)
    .innerJoin(feedbackItems, eq(feedbackItems.number, cases.itemNumber))
    .where(eq(cases.number, n))
    .get();
  return found ? { ...found, escalated: isEscalation(found.action) } : null;
}
