import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "@/server/db/schema";

export type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };
export type Journal = "wal" | "delete" | "none";
export type OpenOptions = { create: boolean; journal: Journal };

export const DEFAULT_DB_PATH = ".data/echoboard.db";

// Long enough for the setup step and the server to take turns on the one file.
const BUSY_TIMEOUT_MS = 5000;

const JOURNAL_MODES: Readonly<Record<Exclude<Journal, "none">, string>> = {
  wal: "WAL",
  delete: "DELETE",
};

// On globalThis so a dev-server reload reuses the open connection instead of opening another.
const shared = globalThis as typeof globalThis & { echoboardDb?: Db };

export function dataFilePath(): string {
  // Not ??: an empty value means unset, never a file with no name.
  return process.env.ECHOBOARD_DB_PATH || DEFAULT_DB_PATH;
}

export function openDatabase(path: string, opts: OpenOptions): Db {
  const client = new Database(path, { fileMustExist: !opts.create });
  try {
    client.pragma("foreign_keys = ON");
    // So the row an INSERT OR REPLACE would remove fires the item guard's delete trigger.
    client.pragma("recursive_triggers = ON");
    client.pragma(`busy_timeout = ${BUSY_TIMEOUT_MS}`);
    if (opts.journal !== "none") client.pragma(`journal_mode = ${JOURNAL_MODES[opts.journal]}`);
  } catch (error) {
    client.close();
    throw error;
  }
  return drizzle(client, { schema });
}

/**
 * Whether the file holds a seed_complete row, the one mark of a finished data file. Read-only, so
 * neither a pragma nor crash recovery (a hot journal's rollback, a WAL's checkpoint) can change the
 * bytes of a file that is not set up; a WAL-mode file still gains -wal and -shm.
 */
export function hasSeedComplete(path: string): boolean {
  const client = new Database(path, { readonly: true, fileMustExist: true, timeout: BUSY_TIMEOUT_MS });
  try {
    const seeded = drizzle(client, { schema })
      .select({ key: schema.meta.key })
      .from(schema.meta)
      .where(eq(schema.meta.key, schema.META_KEYS.seedComplete))
      .get();
    return seeded !== undefined;
  } finally {
    client.close();
  }
}

function openSetUpFile(path: string): Db {
  if (!hasSeedComplete(path)) throw new Error("it has no seed_complete row");
  return openDatabase(path, { create: false, journal: "wal" });
}

/**
 * The app's one connection, opened on first call and never at import, so a build needs no data
 * file. It never creates, migrates or seeds a file, so no request can start a seed.
 */
export function getDb(): Db {
  if (shared.echoboardDb) return shared.echoboardDb;
  const path = dataFilePath();
  try {
    shared.echoboardDb = openSetUpFile(path);
  } catch (cause) {
    throw new Error(`The data file ${path} is missing or not set up; the setup step makes it.`, {
      cause,
    });
  }
  return shared.echoboardDb;
}

/** Closes the shared connection, so the next getDb opens the file again. */
export function closeDb(): void {
  shared.echoboardDb?.$client.close();
  delete shared.echoboardDb;
}
