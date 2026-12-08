"use server";

import { typed } from "@/lib/form-text";
import { getDb } from "@/server/db/client";
import { intake, type IntakeResult } from "@/server/intake/intake";
import { FIELDS, type Field } from "@/server/intake/submission-schema";

export type FeedbackFormState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "failed"; values: Record<Field, string> }
  | { status: "invalid"; errors: Partial<Record<Field, string>>; values: Record<Field, string> };

// Never intake's result itself: the browser can read an action's answer, and labels and the
// decided action are for analysts only.
export async function submitFeedback(_prev: FeedbackFormState, form: FormData): Promise<FeedbackFormState> {
  const values = Object.fromEntries(FIELDS.map((field) => [field, typed(form, field)])) as Record<Field, string>;
  let result: IntakeResult;
  try {
    result = await intake(getDb(), {
      submissionId: form.get("submissionId"),
      message: form.get("message"),
      name: form.get("name"),
      email: form.get("email"),
      rating: form.get("rating"),
      channel: form.get("channel"),
    });
  } catch (error) {
    console.error("Saving feedback failed:", error);
    return { status: "failed", values };
  }
  if (result.status === "saved") return { status: "saved" };
  // A refused submission id has no field to show its error on, so it fails like a refusal.
  if (result.status === "invalid" && Object.keys(result.errors).length > 0) {
    return { status: "invalid", errors: result.errors, values };
  }
  return { status: "failed", values };
}
