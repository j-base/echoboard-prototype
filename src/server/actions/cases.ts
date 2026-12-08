"use server";

import { revalidatePath } from "next/cache";
import { CASE_STATUSES, STAFF } from "@/lib/domain";
import { requireAnalyst } from "@/server/auth/session";
import { setCaseOwner, setCaseStatus } from "@/server/db/case-writes";
import { getDb } from "@/server/db/client";

export type CaseChangeState = { status: "idle" } | { status: "error"; message: string };

// A plain positive whole number; nine digits at most keeps every accepted number inside a signed 32-bit integer.
const CASE_NUMBER_FORM = /^[1-9][0-9]{0,8}$/;
const REFUSED: CaseChangeState = {
  status: "error",
  message: "That change could not be made. Reload the page and try again.",
};

function caseNumberOf(form: FormData): number | null {
  const value = form.get("caseNumber");
  return typeof value === "string" && CASE_NUMBER_FORM.test(value) ? Number(value) : null;
}

const oneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (values as readonly string[]).includes(value);

// The session is checked before the form is read, so a visitor learns nothing from a refusal.
export async function assignCase(_prev: CaseChangeState, form: FormData): Promise<CaseChangeState> {
  await requireAnalyst();
  const caseNumber = caseNumberOf(form);
  const owner = form.get("owner");
  if (caseNumber === null || !oneOf(STAFF, owner)) return REFUSED;
  if (setCaseOwner(getDb(), caseNumber, owner) === "not_found") return REFUSED;
  revalidatePath("/", "layout");
  return { status: "idle" };
}

export async function changeCaseStatus(_prev: CaseChangeState, form: FormData): Promise<CaseChangeState> {
  await requireAnalyst();
  const caseNumber = caseNumberOf(form);
  const status = form.get("status");
  if (caseNumber === null || !oneOf(CASE_STATUSES, status)) return REFUSED;
  if (setCaseStatus(getDb(), caseNumber, status) === "not_found") return REFUSED;
  revalidatePath("/", "layout");
  return { status: "idle" };
}
