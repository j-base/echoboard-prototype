import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { StaffName } from "@/lib/domain";
import { DEMO_ANALYST_NAME } from "@/server/auth/demo-account";
import { isLocalRequest, notLocalMessage } from "@/server/auth/local-host";
import { createSessionRow, deleteSessionRow, readSession } from "@/server/auth/tokens";
import { getDb } from "@/server/db/client";

export type Analyst = { name: StaffName };

const SESSION_COOKIE = "echoboard_session";
// Not secure, as the app serves plain http on loopback. No maxAge, so the cookie ends with the
// browser; the session row it names has no age limit and goes only on a sign-out or a login sent
// with this cookie.
const COOKIE_OPTIONS = { httpOnly: true, sameSite: "lax", path: "/", secure: false } as const;

// Keyed by the token, so a cookie set or cleared earlier in the request is never answered stale.
const analystFor = cache((token: string): Analyst | null =>
  readSession(getDb(), token) ? { name: DEMO_ANALYST_NAME } : null,
);

/**
 * The refusal for a request addressed to a name other than this computer's own, or sent from a page
 * at one, or null. An action sent to a path whose page does not hold it is passed on to the page that
 * does under this computer's own address, so there only the Origin still names the foreign page.
 */
export async function hostRefusal(): Promise<string | null> {
  const sent = await headers();
  const host = sent.get("host");
  return isLocalRequest(host, sent.get("origin")) ? null : notLocalMessage(host);
}

/** Throws the refusal for a request addressed to any other name, before anything is read. */
export async function requireLocalHost(): Promise<void> {
  const refusal = await hostRefusal();
  if (refusal !== null) throw new Error(refusal);
}

export async function getSession(): Promise<Analyst | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token === undefined ? null : analystFor(token);
}

/**
 * The signed-in analyst; a request addressed to another name is refused, and anyone else is sent to
 * the login page, before anything is read.
 */
export async function requireAnalyst(): Promise<Analyst> {
  await requireLocalHost();
  const analyst = await getSession();
  if (!analyst) redirect("/login");
  return analyst;
}

export async function startSession(): Promise<void> {
  const token = createSessionRow(getDb());
  (await cookies()).set(SESSION_COOKIE, token, COOKIE_OPTIONS);
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token !== undefined) deleteSessionRow(getDb(), token);
  store.delete(SESSION_COOKIE);
}
