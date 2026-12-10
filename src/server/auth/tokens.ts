import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { DEMO_PASSWORD, DEMO_USERNAME } from "@/server/auth/demo-account";
import type { Db } from "@/server/db/client";
import { META_KEYS, meta, sessions } from "@/server/db/schema";

export type SessionRow = typeof sessions.$inferSelect;

const ID_BYTES = 32;
const SECRET_BYTES = 32;
// 32 bytes, then a 32-byte HMAC-SHA256, each in unpadded base64url: 43 characters apiece.
const TOKEN_FORM = /^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/;

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest();

// Equal-length digests, so timingSafeEqual never throws and the time taken never shows how much matched.
const sameDigest = (received: string, expected: string) =>
  timingSafeEqual(sha256(received), sha256(expected));

const rowKey = (id: Buffer) => sha256(id).toString("hex");

const sign = (id: Buffer, secret: string) => createHmac("sha256", secret).update(id).digest("base64url");

function sessionSecret(db: Db): string | undefined {
  return db
    .select({ value: meta.value })
    .from(meta)
    .where(eq(meta.key, META_KEYS.sessionSecret))
    .get()?.value;
}

/** Stores a new random session secret, the key that signs every token naming this file's sessions. */
export function writeSessionSecret(db: Db): void {
  const secret = randomBytes(SECRET_BYTES).toString("base64url");
  db.insert(meta).values({ key: META_KEYS.sessionSecret, value: secret }).run();
}

/** The row key a token names, or null unless its shape, its id's spelling and its signature are right. */
function verifiedRowKey(db: Db, token: string): string | null {
  if (!TOKEN_FORM.test(token)) return null;
  const dot = token.lastIndexOf(".");
  const idText = token.slice(0, dot);
  const id = Buffer.from(idText, "base64url");
  // Decoding ignores the last character's two unused low bits, so only the spelling that encodes back counts.
  if (id.toString("base64url") !== idText) return null;
  const secret = sessionSecret(db);
  if (!secret) return null;
  // Compared as text, not decoded bytes, so a signature with altered unused low bits is refused.
  if (!sameDigest(token.slice(dot + 1), sign(id, secret))) return null;
  return rowKey(id);
}

/** True only for the demo account's exact user name and password; both are always compared. */
export function checkCredentials(username: string, password: string): boolean {
  const usernameMatches = sameDigest(username, DEMO_USERNAME);
  const passwordMatches = sameDigest(password, DEMO_PASSWORD);
  return usernameMatches && passwordMatches;
}

/** Stores a new session under the hash of its random id and returns the token naming it. */
export function createSessionRow(db: Db, now: Date = new Date()): string {
  const secret = sessionSecret(db);
  if (!secret) throw new Error("The data file has no session secret; the setup step writes one.");
  const id = randomBytes(ID_BYTES);
  db.insert(sessions).values({ tokenHash: rowKey(id), createdAt: now }).run();
  return `${id.toString("base64url")}.${sign(id, secret)}`;
}

/** The session a token names, or null for any token that is malformed, forged or ended. */
export function readSession(db: Db, token: string): SessionRow | null {
  const key = verifiedRowKey(db, token);
  if (key === null) return null;
  return db.select().from(sessions).where(eq(sessions.tokenHash, key)).get() ?? null;
}

/** Ends the session a genuine token names; any other token ends nothing. */
export function deleteSessionRow(db: Db, token: string): void {
  const key = verifiedRowKey(db, token);
  if (key !== null) db.delete(sessions).where(eq(sessions.tokenHash, key)).run();
}
