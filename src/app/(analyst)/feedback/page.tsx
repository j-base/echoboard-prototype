import type { Metadata } from "next";
import { WorklistTable } from "@/components/feedback/WorklistTable";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { requireAnalyst } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { listWorklist } from "@/server/queries/worklist";

export const metadata: Metadata = { title: "Feedback" };

export default async function FeedbackPage() {
  await requireAnalyst();
  const rows = listWorklist(getDb());
  return (
    <>
      <PageHeader title="Feedback" note={rows.length === 1 ? "1 item" : `${rows.length} items`} />
      <Card>
        <WorklistTable rows={rows} />
      </Card>
    </>
  );
}
