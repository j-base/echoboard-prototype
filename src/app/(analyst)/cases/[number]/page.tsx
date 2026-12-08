import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseView } from "@/components/cases/CaseView";
import { PageHeader } from "@/components/shell/PageHeader";
import { formatCaseNumber, parseRouteNumber } from "@/lib/format";
import { requireAnalyst } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getCase } from "@/server/queries/cases";

export const metadata: Metadata = { title: "Case" };

// Anything but a plain number is not found before the data is read, so "01" or "1.0" never shows case 1.
export default async function CasePage({ params }: PageProps<"/cases/[number]">) {
  await requireAnalyst();
  const number = parseRouteNumber((await params).number);
  const detail = number === null ? null : getCase(getDb(), number);
  if (detail === null) notFound();
  return (
    <>
      <PageHeader title={`Case ${formatCaseNumber(detail.number)}`} />
      <CaseView detail={detail} />
    </>
  );
}
