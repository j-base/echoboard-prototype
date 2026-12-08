"use server";

import { redirect } from "next/navigation";
import { typed } from "@/lib/form-text";
import { endSession, startSession } from "@/server/auth/session";
import { checkCredentials } from "@/server/auth/tokens";

export type LoginState = { status: "idle" } | { status: "error" };

// Always to the dashboard, never to an address the request names.
export async function logIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!checkCredentials(typed(form, "username"), typed(form, "password"))) return { status: "error" };
  await endSession();
  await startSession();
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}
