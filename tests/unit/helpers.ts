import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { openDatabase, type Db } from "@/server/db/client";
import { META_KEYS, meta } from "@/server/db/schema";

const SECRET_BYTES = 32;

export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../drizzle", import.meta.url));

/** A migrated in-memory database holding a session secret, as a set-up data file does. */
export function createTestDb(): Db {
  const db = openDatabase(":memory:", { create: true, journal: "none" });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  const secret = randomBytes(SECRET_BYTES).toString("base64url");
  db.insert(meta).values({ key: META_KEYS.sessionSecret, value: secret }).run();
  return db;
}
