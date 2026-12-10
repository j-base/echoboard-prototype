"use server";

import { revalidatePath } from "next/cache";
import { CASE_STATUS_LABELS, CASE_STATUSES, STAFF } from "@/lib/domain";
import { parseRouteNumber } from "@/lib/format";
import { requireAnalyst, requireLocalChange } from "@/server/auth/session";
import { setCaseOwner } from "@/server/db/case-writes";
import { getDb } from "@/server/db/client";
import { changeStatusAndSend } from "@/server/surveys/send-on-resolve";

export type CaseChangeState =
  | { status: "idle" }
  | { status: "changed"; message: string }
  | { status: "error"; message: string };

const REFUSED: CaseChangeState = {
  status: "error",
  message: "That change could not be made. Reload the page and try again.",
};

// Every case opens on the empty choice and a reload selects it again, so the general advice cannot help.
const NO_OWNER_CHOSEN: CaseChangeState = { status: "error", message: "Choose a person, then press Assign." };

// Parsed the way an item or case address is, so a form's "01" never reaches case 1.
function caseNumberOf(form: FormData): number | null {
  const value = form.get("caseNumber");
  return typeof value === "string" ? parseRouteNumber(value) : null;
}

const oneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (values as readonly string[]).includes(value);

// The session is checked before the form is read, so a visitor learns nothing from a refusal.
export async function assignCase(_prev: CaseChangeState, form: FormData): Promise<CaseChangeState> {
  await requireLocalChange();
  await requireAnalyst();
  const caseNumber = caseNumberOf(form);
  const owner = form.get("owner");
  if (caseNumber === null) return REFUSED;
  if (owner === "") return NO_OWNER_CHOSEN;
  if (!oneOf(STAFF, owner)) return REFUSED;
  if (setCaseOwner(getDb(), caseNumber, owner) === "not_found") return REFUSED;
  revalidatePath("/", "layout");
  return { status: "changed", message: `Assigned to ${owner}` };
}

export async function changeCaseStatus(_prev: CaseChangeState, form: FormData): Promise<CaseChangeState> {
  await requireLocalChange();
  await requireAnalyst();
  const caseNumber = caseNumberOf(form);
  const status = form.get("status");
  if (caseNumber === null || !oneOf(CASE_STATUSES, status)) return REFUSED;
  if (changeStatusAndSend(getDb(), caseNumber, status) === "not_found") return REFUSED;
  revalidatePath("/", "layout");
  return { status: "changed", message: `Moved to ${CASE_STATUS_LABELS[status]}` };
}
