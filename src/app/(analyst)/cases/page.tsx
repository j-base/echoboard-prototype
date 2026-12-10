import type { Metadata } from "next";
import { CaseListTable } from "@/components/cases/CaseListTable";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { requireAnalyst } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { listCases } from "@/server/queries/cases";

export const metadata: Metadata = { title: "Cases" };

export default async function CasesPage() {
  await requireAnalyst();
  const rows = listCases(getDb());
  return (
    <>
      <PageHeader title="Cases" />
      <Card>
        <CaseListTable rows={rows} />
      </Card>
    </>
  );
}
