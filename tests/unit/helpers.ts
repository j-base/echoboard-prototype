import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { writeSessionSecret } from "@/server/auth/tokens";
import { openDatabase, type Db } from "@/server/db/client";

export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../drizzle", import.meta.url));

/** A migrated in-memory database holding a session secret, as a set-up data file does. */
export function createTestDb(): Db {
  const db = openDatabase(":memory:", { create: true, journal: "none" });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  writeSessionSecret(db);
  return db;
}
