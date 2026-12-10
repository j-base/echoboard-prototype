import { createHash, createHmac, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { DEMO_PASSWORD, DEMO_USERNAME } from "@/server/auth/demo-account";
import { checkCredentials, createSessionRow, deleteSessionRow, readSession } from "@/server/auth/tokens";
import type { Db } from "@/server/db/client";
import { META_KEYS, meta, sessions } from "@/server/db/schema";
import { createTestDb } from "./helpers";

const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const ID_BYTES = 32;
const SHORT_ID_BYTES = ID_BYTES / 2;
// XOR on a character's alphabet index: the top bit always carries data, the bottom bit of a
// 43-character encoding's last character never does.
const DATA_BIT = 32;
const UNUSED_BIT = 1;
const LAST = 42;
const NOW = new Date(2026, 10, 2, 9, 30);

const SECRET_ROW = eq(meta.key, META_KEYS.sessionSecret);

function secretOf(db: Db): string {
  const row = db.select().from(meta).where(SECRET_ROW).get();
  if (!row) throw new Error("the test database has no session secret");
  return row.value;
}

const sign = (id: Buffer, secret: string) => createHmac("sha256", secret).update(id).digest("base64url");
const decoded = (text: string) => Buffer.from(text, "base64url");

/** `text` with the character at `at` moved by `bit` in the base64url alphabet. */
function flipped(text: string, at: number, bit: number): string {
  const moved = BASE64URL[BASE64URL.indexOf(text[at]) ^ bit];
  return `${text.slice(0, at)}${moved}${text.slice(at + 1)}`;
}

describe("readSession", () => {
  let db: Db;
  let token: string;
  let id: string;
  let mac: string;

  beforeEach(() => {
    db = createTestDb();
    token = createSessionRow(db, NOW);
    [id, mac] = token.split(".");
  });

  it("reads a fresh token as a session whose row holds the id's SHA-256, never the id", () => {
    const rowKey = createHash("sha256").update(decoded(id)).digest("hex");

    expect(token).toBe(`${id}.${sign(decoded(id), secretOf(db))}`);
    expect(decoded(id)).toHaveLength(ID_BYTES);
    expect(readSession(db, token)).toEqual({ tokenHash: rowKey, createdAt: NOW });
    expect(db.select().from(sessions).all()).toEqual([{ tokenHash: rowKey, createdAt: NOW }]);
  });

  it.each<[string, () => string]>([
    ["an altered signature", () => `${id}.${flipped(mac, 0, DATA_BIT)}`],
    ["an altered id", () => `${flipped(id, 0, DATA_BIT)}.${mac}`],
    ["a token with no dot", () => `${id}${mac}`],
    ["an unknown id", () => {
      const other = randomBytes(ID_BYTES);
      return `${other.toString("base64url")}.${sign(other, secretOf(db))}`;
    }],
    ["a token whose row was deleted", () => {
      deleteSessionRow(db, token);
      return token;
    }],
    ["a token signed with another secret", () => `${id}.${sign(decoded(id), randomBytes(ID_BYTES).toString("base64url"))}`],
    ["a token when the session_secret row is missing", () => {
      db.delete(meta).where(SECRET_ROW).run();
      return token;
    }],
    ["a token signed with an empty session_secret", () => {
      db.update(meta).set({ value: "" }).where(SECRET_ROW).run();
      return `${id}.${sign(decoded(id), "")}`;
    }],
    ["a truncated signature", () => token.slice(0, -1)],
    ["a signature with = appended", () => `${token}=`],
    ["an id with = appended", () => {
      expect(decoded(`${id}=`).equals(decoded(id))).toBe(true);
      return `${id}=.${mac}`;
    }],
    ["a signature whose last character differs only in unused low bits", () => {
      const forged = flipped(mac, LAST, UNUSED_BIT);
      expect(decoded(forged).equals(decoded(mac))).toBe(true);
      return `${id}.${forged}`;
    }],
    ["an id whose last character differs only in unused low bits", () => {
      const forged = flipped(id, LAST, UNUSED_BIT);
      expect(decoded(forged).equals(decoded(id))).toBe(true);
      return `${forged}.${mac}`;
    }],
    // Only the shape check refuses this one: its id is spelled canonically, signed with the database's
    // own secret and has a row. The id with = appended is refused by the spelling check as well.
    ["a correctly signed id of another length, with a row under its key", () => {
      const short = randomBytes(SHORT_ID_BYTES);
      const key = createHash("sha256").update(short).digest("hex");
      db.insert(sessions).values({ tokenHash: key, createdAt: NOW }).run();
      return `${short.toString("base64url")}.${sign(short, secretOf(db))}`;
    }],
    ["an over-long cookie", () => `${token}${"A".repeat(4096)}`],
  ])("reads %s as no session, without throwing", (_, forge) => {
    expect(readSession(db, forge())).toBeNull();
  });

  it("deleteSessionRow ends only its own token's session, and a forged token ends none", () => {
    const other = createSessionRow(db, NOW);

    deleteSessionRow(db, `${id}.${flipped(mac, 0, DATA_BIT)}`);
    expect(readSession(db, token)).not.toBeNull();

    deleteSessionRow(db, token);
    expect(readSession(db, token)).toBeNull();
    expect(readSession(db, other)).not.toBeNull();
  });
});

describe("createSessionRow", () => {
  it("refuses without a session secret and stores no row", () => {
    const db = createTestDb();
    db.delete(meta).where(SECRET_ROW).run();

    expect(() => createSessionRow(db, NOW)).toThrow(/session secret/);
    expect(db.select().from(sessions).all()).toEqual([]);
  });
});

describe("checkCredentials", () => {
  it.each<[string, boolean, string, string]>([
    ["the right pair", true, DEMO_USERNAME, DEMO_PASSWORD],
    ["a wrong user name", false, "analyst2", DEMO_PASSWORD],
    ["a wrong password", false, DEMO_USERNAME, "echoboard-dem0"],
    ["empty values", false, "", ""],
    ["a longer password", false, DEMO_USERNAME, `${DEMO_PASSWORD}x`],
  ])("with %s gives %s", (_, accepted, username, password) => {
    expect(checkCredentials(username, password)).toBe(accepted);
  });
});
