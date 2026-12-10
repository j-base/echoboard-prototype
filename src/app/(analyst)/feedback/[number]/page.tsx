import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ItemView } from "@/components/feedback/ItemView";
import { PageHeader } from "@/components/shell/PageHeader";
import { formatItemNumber, parseRouteNumber } from "@/lib/format";
import { requireAnalyst } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { getItem } from "@/server/queries/worklist";

export const metadata: Metadata = { title: "Feedback item" };

// Anything but a plain number is not found before the data is read, so "01" or "1.0" never shows item 1.
export default async function FeedbackItemPage({ params }: PageProps<"/feedback/[number]">) {
  await requireAnalyst();
  const number = parseRouteNumber((await params).number);
  const item = number === null ? null : getItem(getDb(), number);
  if (item === null) notFound();
  return (
    <>
      <PageHeader title={`Feedback item ${formatItemNumber(item.number)}`} />
      <ItemView item={item} />
    </>
  );
}
