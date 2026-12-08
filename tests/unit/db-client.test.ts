import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, dataFilePath, DEFAULT_DB_PATH, getDb, openDatabase } from "@/server/db/client";
import { META_KEYS, meta } from "@/server/db/schema";
import { MIGRATIONS_FOLDER } from "./helpers";

// Enough changed pages that SQLite writes some to the file while the write is still open.
const SPILL_ROWS = 50;
const SPILL_ROW_BYTES = 1000;

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "echoboard-db-"));
});

afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

/** A migrated DELETE-journal file at `name`, with a seed_complete row when `seeded`. */
function migratedFile(name: string, seeded: boolean): string {
  const path = join(dir, name);
  const db = openDatabase(path, { create: true, journal: "delete" });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  if (seeded) db.insert(meta).values({ key: META_KEYS.seedComplete, value: "test" }).run();
  db.$client.close();
  vi.stubEnv("ECHOBOARD_DB_PATH", path);
  return path;
}

/**
 * An unseeded file copied mid-write beside its hot journal, as a crash leaves it, and the
 * source's bytes once rolled back.
 */
function crashedMidWrite(): { path: string; rolledBack: Buffer } {
  const source = migratedFile("source.db", false);
  const writer = new Database(source, { fileMustExist: true });
  // One cached page makes SQLite write changed pages to the file before the commit.
  writer.pragma("cache_size = 1");
  writer.exec("BEGIN");
  const insert = writer.prepare("INSERT INTO meta (key, value) VALUES (?, ?)");
  for (let row = 0; row < SPILL_ROWS; row++) insert.run(`filler-${row}`, "x".repeat(SPILL_ROW_BYTES));
  const path = join(dir, "crashed.db");
  copyFileSync(source, path);
  copyFileSync(`${source}-journal`, `${path}-journal`);
  writer.exec("ROLLBACK");
  writer.close();
  vi.stubEnv("ECHOBOARD_DB_PATH", path);
  return { path, rolledBack: readFileSync(source) };
}

describe("dataFilePath", () => {
  it("reads an empty ECHOBOARD_DB_PATH as unset, naming the default data file", () => {
    vi.stubEnv("ECHOBOARD_DB_PATH", "");

    expect(dataFilePath()).toBe(DEFAULT_DB_PATH);
  });
});

describe("openDatabase", () => {
  it("refuses a missing file unless it may create one, and creates no file", () => {
    const path = join(dir, "missing.db");

    expect(() => openDatabase(path, { create: false, journal: "none" })).toThrow();
    expect(existsSync(path)).toBe(false);
  });
});

describe("getDb", () => {
  it("opens a set-up file in WAL mode and keeps that one connection", () => {
    migratedFile("ready.db", true);

    const db = getDb();

    expect(db.$client.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(getDb()).toBe(db);
  });

  it("throws for a missing data file and creates no file", () => {
    const path = join(dir, "missing.db");
    vi.stubEnv("ECHOBOARD_DB_PATH", path);

    expect(() => getDb()).toThrow(path);
    expect(existsSync(path)).toBe(false);
  });

  it("throws for a file with no seed_complete row and leaves it as it was", () => {
    const path = migratedFile("unseeded.db", false);
    const bytes = readFileSync(path);

    expect(() => getDb()).toThrow(path);
    expect(readFileSync(path).equals(bytes)).toBe(true);
    expect(existsSync(`${path}-wal`)).toBe(false);
    expect(existsSync(`${path}-shm`)).toBe(false);
  });

  it("throws for a file a crash left mid-write and leaves it and its journal as they were", () => {
    const { path, rolledBack } = crashedMidWrite();
    const bytes = readFileSync(path);
    const journal = readFileSync(`${path}-journal`);
    // Rolling the journal back would change the file, so a read-write check would rewrite it.
    expect(bytes.equals(rolledBack)).toBe(false);

    expect(() => getDb()).toThrow(path);
    expect(readFileSync(path).equals(bytes)).toBe(true);
    expect(readFileSync(`${path}-journal`).equals(journal)).toBe(true);
  });
});
