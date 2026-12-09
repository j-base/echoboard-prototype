"use server";

import { typed } from "@/lib/form-text";
import { requireLocalChange } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { intake, type IntakeResult } from "@/server/intake/intake";
import { FIELDS, submissionSchema, type Field } from "@/server/intake/submission-schema";

export type FeedbackFormState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "failed"; values: Record<Field, string>; submissionId: string }
  | {
      status: "invalid";
      errors: Partial<Record<Field, string>>;
      values: Record<Field, string>;
      submissionId: string;
    }
  | { status: "already_sent"; values: Record<Field, string>; submissionId: string };

// Only an edited page sends a malformed or missing id; handing it back would fail every later send.
const usableId = (sent: string) =>
  submissionSchema.shape.submissionId.safeParse(sent).success ? sent : crypto.randomUUID();

// Never intake's result itself: the browser can read an action's answer, and labels and the
// decided action are for analysts only. A state the form shows again carries the submission id its
// next send uses: the one sent, or a fresh one when that id is not usable or already holds different
// feedback.
export async function submitFeedback(_prev: FeedbackFormState, form: FormData): Promise<FeedbackFormState> {
  await requireLocalChange();
  const values = Object.fromEntries(FIELDS.map((field) => [field, typed(form, field)])) as Record<Field, string>;
  const submissionId = usableId(typed(form, "submissionId"));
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
    return { status: "failed", values, submissionId };
  }
  if (result.status === "saved") return { status: "saved" };
  if (result.status === "already_sent") return { status: "already_sent", values, submissionId: crypto.randomUUID() };
  // A refused submission id has no field to show its error on, so it fails like a refusal.
  if (result.status === "invalid" && Object.keys(result.errors).length > 0) {
    return { status: "invalid", errors: result.errors, values, submissionId };
  }
  return { status: "failed", values, submissionId };
}
