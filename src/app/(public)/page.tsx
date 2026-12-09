import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { PublicAside } from "@/components/ui/PublicAside";
import { requireLocalHost } from "@/server/auth/session";

export const metadata: Metadata = { title: "Leave feedback" };

export default async function FeedbackPage() {
  await requireLocalHost();
  return (
    <>
      <FeedbackForm submissionId={crypto.randomUUID()} />
      <PublicAside href="/login">Staff sign in</PublicAside>
    </>
  );
}
