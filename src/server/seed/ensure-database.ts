import { randomBytes } from "node:crypto";
import { existsSync, linkSync, lstatSync, readdirSync, realpathSync, rmSync, statSync, unlinkSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { writeSessionSecret } from "@/server/auth/tokens";
import { DEFAULT_DB_PATH, hasSeedComplete, openDatabase, type Db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { loadSeed } from "@/server/seed/seed-items";

export type SetupOutcome = "kept" | "created";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../../drizzle", import.meta.url));
const STAGING_SUFFIX = ".seeding";
const STAGING_ID_BYTES = 6;
// SQLite replays these onto whatever file next takes their name, so a missing file's are removed.
const SIDECAR_SUFFIXES = ["-wal", "-shm", "-journal"] as const;

const isPresent = (path: string) => lstatSync(path, { throwIfNoEntry: false }) !== undefined;

// The triggers drizzle/0001_item_guard.sql puts on feedback_items, which no change or delete passes.
const ITEM_GUARDS = ["feedback_items_no_delete", "feedback_items_no_update"] as const;

const MOVE_ASIDE = "Move it aside, with any -wal, -shm or -journal file next to it, to start a new one.";

const unusable = (path: string, reason: string) =>
  new Error(`The data file ${path} ${reason}; it was left as it is. ${MOVE_ASIDE}`);

// Migrate wraps the database's error in one whose message is the raw query text.
function causeMessage(error: unknown): string {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  return cause instanceof Error ? cause.message : String(cause);
}

// Code points a volume that ignores case (HFS+) also drops from names, so one inside a name still
// reaches the file named without it.
const IGNORED_IN_NAMES = /[\u200C-\u200F\u202A-\u202E\u206A-\u206F\uFEFF]/g;

// Upper-casing first also folds the long s (U+017F), which a volume that ignores case reads as s.
const foldCase = (path: string) => path.replace(IGNORED_IN_NAMES, "").toUpperCase().toLowerCase();

/**
 * The real path of the raw path's nearest existing entry, then the rest as written. Resolving
 * `..` before the real path would miss `{link}/..`, which climbs from the link's target.
 */
function realPath(path: string): string {
  const rest: string[] = [];
  let existing = path;
  while (!existsSync(existing) && dirname(existing) !== existing) {
    rest.unshift(basename(existing));
    existing = dirname(existing);
  }
  return join(realpathSync.native(existing), ...rest);
}

// Both exist and are one file, which a hard link or a mount alias hides from the real path.
function sameFile(a: string, b: string): boolean {
  const left = statSync(a, { bigint: true, throwIfNoEntry: false });
  const right = statSync(b, { bigint: true, throwIfNoEntry: false });
  return left !== undefined && right !== undefined && left.dev === right.dev && left.ino === right.ino;
}

// The default is relative to the working directory, which npm sets to the repo root; run from
// anywhere else, that names another file, so the root's own default is refused as well. Its -wal,
// -shm, -journal and staging copies are refused too, as a reset deletes what it is aimed at.
// Compared without case, as no real path settles the case of an absent file; on a volume that
// heeds case or keeps those dropped code points, this also refuses a different file whose name
// differs only in them, the safe side.
function isDefaultFile(path: string, root: string): boolean {
  const target = foldCase(realPath(path));
  return [DEFAULT_DB_PATH, join(root, DEFAULT_DB_PATH)].some((candidate) => {
    const file = foldCase(realPath(candidate));
    return (
      target === file ||
      SIDECAR_SUFFIXES.some((suffix) => target === `${file}${suffix}`) ||
      target.startsWith(`${file}${STAGING_SUFFIX}`) ||
      sameFile(path, candidate)
    );
  });
}

function removeLeftovers(path: string): void {
  for (const suffix of SIDECAR_SUFFIXES) rmSync(`${path}${suffix}`, { force: true });
  const staging = `${basename(path)}${STAGING_SUFFIX}`;
  for (const name of readdirSync(dirname(path))) {
    if (name.startsWith(staging)) rmSync(join(dirname(path), name), { force: true });
  }
}

function inspect(path: string): SetupOutcome {
  let complete: boolean;
  try {
    complete = hasSeedComplete(path);
  } catch (cause) {
    throw unusable(path, `could not be read (${cause instanceof Error ? cause.message : String(cause)})`);
  }
  if (!complete) throw unusable(path, "has no seed_complete row, so it is not a finished data file");
  return "kept";
}

// The migrator runs ROLLBACK unguarded after a failed statement. When SQLite has already ended the
// transaction itself (an I/O error, a full disk), that ROLLBACK throws, and its error would replace
// the one that names the cause; with no transaction open there is nothing to undo, so it is skipped.
function migrateNamingCause(db: Db, migrationsFolder: string): void {
  const client = db.$client;
  const prepare = client.prepare;
  client.prepare = ((source: string) =>
    prepare.call(client, source === "ROLLBACK" && !client.inTransaction ? "SELECT 1" : source)) as typeof prepare;
  try {
    migrate(db, { migrationsFolder });
  } finally {
    client.prepare = prepare;
  }
}

function migrateKept(db: Db, path: string, migrationsFolder: string): void {
  try {
    migrateNamingCause(db, migrationsFolder);
  } catch {
    // Migrate reads the last applied migration before its BEGIN, so an overlapping start can apply
    // it first and fail this attempt; the retry then finds nothing pending. Each attempt rolls back.
    // This holds only while each migration fails, or changes nothing, when run twice: plain CREATE
    // fails, and a drizzle-kit table rebuild runs again and records itself twice but copies rows
    // unchanged; a data UPDATE or INSERT would apply twice.
    try {
      migrateNamingCause(db, migrationsFolder);
    } catch (cause) {
      throw new Error(
        `The data file ${path} could not be brought up to the latest migration (${causeMessage(cause)}); ` +
          `its migration was rolled back. ${MOVE_ASIDE}`,
      );
    }
  }
}

// Returns the tables holding a row that points at a missing row. It runs after migrate's COMMIT,
// so any migration applied stays, whatever it finds or however it fails.
function brokenTables(db: Db, path: string): string[] {
  let broken: { table: string }[];
  try {
    broken = db.$client.pragma("foreign_key_check") as { table: string }[];
  } catch (cause) {
    throw new Error(
      `The data file ${path} could not be checked for rows that point at missing rows (${causeMessage(cause)}); ` +
        "any migration applied to it just now was kept. Start again to check it once more, or move it aside, " +
        "with any -wal, -shm or -journal file next to it, to start a new one.",
    );
  }
  return [...new Set(broken.map((row) => row.table))];
}

// Rebuilding a table drops its triggers, and drizzle-kit's generated rebuild does not make them
// again, so a migration can silently lift the guards that keep feedback items as they arrived.
function missingItemGuards(db: Db): string[] {
  const rows = db.$client
    .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'feedback_items'")
    .all() as { name: string }[];
  const present = new Set(rows.map((row) => row.name));
  return ITEM_GUARDS.filter((guard) => !present.has(guard));
}

// A finished file kept from an earlier start may predate a migration added since; the app never
// migrates, so this is its one chance. Only after inspect, so a file it refuses is never written.
function upgrade(path: string, migrationsFolder: string): SetupOutcome {
  let db: Db;
  try {
    db = openDatabase(path, { create: false, journal: "wal" });
  } catch (cause) {
    // Most likely another connection holding the file, which the switch to WAL waits on; no
    // move-aside advice, as nothing is wrong with the file.
    throw new Error(
      `The data file ${path} could not be opened to bring it up to the latest migration (${causeMessage(cause)}); ` +
        "it was left as it is.",
    );
  }
  let broken: string[];
  let missing: string[];
  try {
    // Off before migrate's BEGIN: inside it, a table rebuild's own PRAGMA foreign_keys=OFF does
    // nothing, and the rebuild's DROP TABLE would fail on a file with cases.
    db.$client.pragma("foreign_keys = OFF");
    migrateKept(db, path, migrationsFolder);
    broken = brokenTables(db, path);
    missing = missingItemGuards(db);
  } finally {
    db.$client.close();
  }
  if (broken.length > 0) {
    throw new Error(
      `The data file ${path} has rows in ${broken.join(", ")} that point at missing rows; ` +
        `any migration applied to it just now was kept. ${MOVE_ASIDE}`,
    );
  }
  if (missing.length > 0) {
    throw new Error(
      `The data file ${path} has lost its item guards (${missing.join(", ")}) that stop feedback items being ` +
        `changed or deleted; any migration applied to it just now was kept. ${MOVE_ASIDE}`,
    );
  }
  return "kept";
}

// A link refuses an existing name where a rename would overwrite it, so a file another writer
// published first is kept and this copy discarded. Each start seeds its own staging copy, so it
// can only publish what it wrote; if an overlapping start's sweep removes that copy first, this
// start fails instead.
function publish(staging: string, path: string): SetupOutcome {
  try {
    linkSync(staging, path);
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    rmSync(staging, { force: true });
    return inspect(path);
  }
  unlinkSync(staging);
  return "created";
}

async function create(path: string, now: Date, migrationsFolder: string): Promise<SetupOutcome> {
  const staging = `${path}${STAGING_SUFFIX}-${randomBytes(STAGING_ID_BYTES).toString("hex")}`;
  const db = openDatabase(staging, { create: true, journal: "delete" });
  try {
    migrateNamingCause(db, migrationsFolder);
    writeSessionSecret(db);
    await loadSeed(db, now);
    db.insert(schema.meta).values({ key: schema.META_KEYS.seedComplete, value: now.toISOString() }).run();
  } finally {
    db.$client.close();
  }
  return publish(staging, path);
}

/**
 * Keeps a finished data file, brought up to the latest migration (refusing one whose migration
 * fails, which it rolls back, whose rows point at missing rows, or that has lost its item guards),
 * or makes one: migrated, seeded and marked finished under a staging name, then published. Without
 * `fresh`, a file it did not finish is never deleted; `fresh` deletes the file first, and refuses
 * the default one, named from the working directory or from `root` (the repo root unless given).
 * `migrationsFolder` (the repo's own unless given) is for tests. Called only by the setup step.
 */
export async function ensureDatabase(
  path: string,
  opts: { now?: Date; fresh?: boolean; root?: string; migrationsFolder?: string } = {},
): Promise<SetupOutcome> {
  const migrationsFolder = opts.migrationsFolder ?? MIGRATIONS_FOLDER;
  if (opts.fresh) {
    if (isDefaultFile(path, opts.root ?? REPO_ROOT)) {
      throw new Error(`Refusing to reset the default data file ${path}; set ECHOBOARD_DB_PATH to another file.`);
    }
    rmSync(path, { force: true });
    removeLeftovers(path);
  } else if (isPresent(path)) {
    inspect(path);
    return upgrade(path, migrationsFolder);
  } else {
    // No await since the absence check, so the gap in which another start could publish a file
    // here, whose -wal this would then remove, stays a few system calls wide.
    removeLeftovers(path);
  }
  return create(path, opts.now ?? new Date(), migrationsFolder);
}
