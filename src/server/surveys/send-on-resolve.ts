import { eq } from "drizzle-orm";
import type { CaseStatus, Channel } from "@/lib/domain";
import { setCaseStatus } from "@/server/db/case-writes";
import type { Db } from "@/server/db/client";
import { cases, feedbackItems, surveyResponses, surveySends, surveySettings } from "@/server/db/schema";
import { newSurveyToken } from "@/server/surveys/survey-token";

export type SendOptions = { now?: Date; token?: () => string };

type Tx = Pick<Db, "select" | "insert">;
type CaseToSend = {
  caseNumber: number;
  itemNumber: number;
  customerName: string;
  customerEmail: string;
  channel: Channel | null;
};

// A missing setting row means no send, as an off one does.
function sendIfAllowed(tx: Tx, found: CaseToSend, opts: SendOptions): void {
  const setting = tx.select().from(surveySettings).get();
  if (!setting?.enabled) return;
  const opened = tx
    .select({ number: surveyResponses.number })
    .from(surveyResponses)
    .where(eq(surveyResponses.followUpItemNumber, found.itemNumber))
    .get();
  if (opened) return;
  // The unique case number keeps an earlier send; a case that already has one gets no other.
  tx.insert(surveySends)
    .values({
      surveyNumber: setting.surveyNumber,
      caseNumber: found.caseNumber,
      token: (opts.token ?? newSurveyToken)(),
      sentAt: opts.now ?? new Date(),
      customerName: found.customerName,
      customerEmail: found.customerEmail,
      channel: found.channel,
    })
    .onConflictDoNothing({ target: surveySends.caseNumber })
    .run();
}

/**
 * Sets the status; on a move into resolved from another status, makes the case's send when the follow-up survey is
 * on and no survey response opened the case. One transaction: the send is saved with the status change or not at all.
 * Immediate, so a second process waits for the lock instead of failing its later write.
 */
export function changeStatusAndSend(
  db: Db,
  caseNumber: number,
  status: CaseStatus,
  opts: SendOptions = {},
): "updated" | "not_found" {
  return db.transaction(
    (tx) => {
      const found = tx
        .select({
          status: cases.status,
          caseNumber: cases.number,
          itemNumber: cases.itemNumber,
          customerName: feedbackItems.customerName,
          customerEmail: feedbackItems.customerEmail,
          channel: feedbackItems.channel,
        })
        .from(cases)
        .innerJoin(feedbackItems, eq(feedbackItems.number, cases.itemNumber))
        .where(eq(cases.number, caseNumber))
        .get();
      if (!found) return "not_found";
      setCaseStatus(tx, caseNumber, status);
      if (status === "resolved" && found.status !== "resolved") sendIfAllowed(tx, found, opts);
      return "updated";
    },
    { behavior: "immediate" },
  );
}
