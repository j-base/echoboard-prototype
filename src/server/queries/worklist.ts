import { desc, eq } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems } from "@/server/db/schema";

type Item = typeof feedbackItems.$inferSelect;

export type WorklistRow = Pick<
  Item,
  | "number"
  | "arrivedAt"
  | "customerName"
  | "message"
  | "theme"
  | "sentiment"
  | "urgency"
  | "action"
  | "actionReason"
> & { caseNumber: number | null };

/** What an item shows beside its number; the submission id only ever serves intake. */
export type ItemContent = Omit<Item, "number" | "submissionId">;
export type ItemDetail = { number: number } & ItemContent & { caseNumber: number | null };

export const itemContent = {
  arrivedAt: feedbackItems.arrivedAt,
  message: feedbackItems.message,
  customerName: feedbackItems.customerName,
  customerEmail: feedbackItems.customerEmail,
  rating: feedbackItems.rating,
  channel: feedbackItems.channel,
  theme: feedbackItems.theme,
  themeEvidence: feedbackItems.themeEvidence,
  sentiment: feedbackItems.sentiment,
  sentimentEvidence: feedbackItems.sentimentEvidence,
  urgency: feedbackItems.urgency,
  urgencyEvidence: feedbackItems.urgencyEvidence,
  action: feedbackItems.action,
  actionRule: feedbackItems.actionRule,
  actionReason: feedbackItems.actionReason,
};

export function listWorklist(db: Db): WorklistRow[] {
  return db
    .select({
      number: feedbackItems.number,
      arrivedAt: feedbackItems.arrivedAt,
      customerName: feedbackItems.customerName,
      message: feedbackItems.message,
      theme: feedbackItems.theme,
      sentiment: feedbackItems.sentiment,
      urgency: feedbackItems.urgency,
      action: feedbackItems.action,
      actionReason: feedbackItems.actionReason,
      caseNumber: cases.number,
    })
    .from(feedbackItems)
    .leftJoin(cases, eq(cases.itemNumber, feedbackItems.number))
    .orderBy(desc(feedbackItems.arrivedAt), desc(feedbackItems.number))
    .all();
}

export function getItem(db: Db, n: number): ItemDetail | null {
  const item = db
    .select({ number: feedbackItems.number, ...itemContent, caseNumber: cases.number })
    .from(feedbackItems)
    .leftJoin(cases, eq(cases.itemNumber, feedbackItems.number))
    .where(eq(feedbackItems.number, n))
    .get();
  return item ?? null;
}
