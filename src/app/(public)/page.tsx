import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";

export const metadata: Metadata = { title: "Leave feedback" };

export default function FeedbackPage() {
  return <FeedbackForm submissionId={crypto.randomUUID()} />;
}
