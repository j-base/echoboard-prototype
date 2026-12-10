import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { failureText } from "@/lib/failure-text";
import { hasSeedComplete, openDatabase } from "@/server/db/client";
import { META_KEYS, meta } from "@/server/db/schema";
import { intake } from "@/server/intake/intake";
import { ensureDatabase, type SetupOutcome } from "@/server/seed/ensure-database";
import { loadSeed, SEED_ITEMS } from "@/server/seed/seed-items";
import { MIGRATIONS_FOLDER } from "./helpers";

vi.mock("@/server/seed/seed-items", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/server/seed/seed-items")>();
  return { ...real, loadSeed: vi.fn(real.loadSeed) };
});

const { loadSeed: realLoadSeed } =
  await vi.importActual<typeof import("@/server/seed/seed-items")>("@/server/seed/seed-items");

const START_DIR = process.cwd();
const DATA_FILE = "data.db";
const NOT_SQLITE = "not a data file";
const SECRET_BYTES = 32;
const WAL_HEADER_BYTES = 32;
// Bytes 18 and 19 of a SQLite header read 1 in rollback-journal mode and 2 in WAL mode.
const JOURNAL_MODE_BYTES = [18, 19] as const;
const ROLLBACK_JOURNAL_MODE = 1;
const WAL_MODE = 2;
// Enough changed pages that SQLite writes some to the file while the write is still open.
const SPILL_ROWS = 50;
const SPILL_ROW_BYTES = 1000;
// A staging copy's name as a start that crashed would leave it.
const LEFTOVER_STAGING = ".seeding-0123456789ab";
const ITEM_GUARDS = ["feedback_items_no_delete", "feedback_items_no_update"];
const SURVEY_TABLES_CHILD_FIRST = [
  "survey_answers",
  "survey_responses",
  "survey_sends",
  "survey_settings",
  "survey_options",
  "survey_questions",
  "surveys",
];

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "echoboard-setup-"));
  vi.mocked(loadSeed).mockReset();
});

afterEach(() => {
  process.chdir(START_DIR);
  rmSync(dir, { recursive: true, force: true });
});

/** A migrated DELETE-journal file with no seed_complete row, or with one when `complete`. */
function migratedFile(path: string, complete = false): void {
  const db = openDatabase(path, { create: true, journal: "delete" });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  if (complete) db.insert(meta).values({ key: META_KEYS.seedComplete, value: "elsewhere" }).run();
  db.$client.close();
}

function countRows(path: string, table: string): number {
  const client = new Database(path, { readonly: true, fileMustExist: true });
  try {
    return (client.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
  } finally {
    client.close();
  }
}

const itemCount = (path: string) => countRows(path, "feedback_items");

function enabledSetting(path: string): number[] {
  const client = new Database(path, { readonly: true, fileMustExist: true });
  try {
    return (client.prepare("SELECT enabled FROM survey_settings").all() as { enabled: number }[]).map((row) => row.enabled);
  } finally {
    client.close();
  }
}

/**
 * Makes a finished file look as it did before the item-guard and survey migrations: the survey tables dropped, each
 * item guard but those in `kept` dropped, and both migration rows forgotten.
 */
function forgetSurveyAndGuardMigrations(path: string, kept: readonly string[] = []): void {
  const client = new Database(path, { fileMustExist: true });
  try {
    for (const table of SURVEY_TABLES_CHILD_FIRST) client.exec(`DROP TABLE ${table}`);
    for (const guard of ITEM_GUARDS) if (!kept.includes(guard)) client.exec(`DROP TRIGGER ${guard}`);
    const latest = "DELETE FROM __drizzle_migrations WHERE created_at = (SELECT max(created_at) FROM __drizzle_migrations)";
    for (let i = 0; i < 2; i++) expect(client.prepare(latest).run().changes).toBe(1);
  } finally {
    client.close();
  }
}

function itemGuards(path: string): string[] {
  const client = new Database(path, { readonly: true, fileMustExist: true });
  try {
    const rows = client.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name").all();
    return (rows as { name: string }[]).map((row) => row.name);
  } finally {
    client.close();
  }
}

/**
 * The real migrations plus one rebuilding feedback_items as drizzle-kit does (a new table, the rows copied, the old
 * table dropped, the new one renamed, its indexes made again), and its triggers too unless `guards` is false, which
 * drizzle-kit does not do: a generated rebuild of feedback_items must re-add the item guards by hand.
 */
function migrationsWithItemRebuild(path: string, { guards = true } = {}): string {
  const folder = join(dir, "migrations");
  cpSync(MIGRATIONS_FOLDER, folder, { recursive: true });
  const client = new Database(path, { readonly: true, fileMustExist: true });
  let statements: string[];
  try {
    const schemaRows = client
      .prepare("SELECT type, sql FROM sqlite_master WHERE tbl_name = 'feedback_items' AND sql IS NOT NULL")
      .all() as { type: string; sql: string }[];
    const columns = (client.pragma("table_info(feedback_items)") as { name: string }[]).map((column) => `\`${column.name}\``);
    statements = [
      "PRAGMA foreign_keys=OFF",
      ...schemaRows.filter((row) => row.type === "table").map((row) => row.sql.replace("`feedback_items`", "`__new_feedback_items`")),
      `INSERT INTO \`__new_feedback_items\`(${columns.join(", ")}) SELECT ${columns.join(", ")} FROM \`feedback_items\``,
      "DROP TABLE `feedback_items`",
      "ALTER TABLE `__new_feedback_items` RENAME TO `feedback_items`",
      "PRAGMA foreign_keys=ON",
      ...schemaRows.filter((row) => row.type !== "table" && (guards || row.type !== "trigger")).map((row) => row.sql),
    ];
  } finally {
    client.close();
  }
  const tag = "9999_item_rebuild";
  writeFileSync(join(folder, `${tag}.sql`), statements.join(";--> statement-breakpoint\n"));
  const journalPath = join(folder, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as { entries: { idx: number; when: number; tag: string }[] };
  const last = journal.entries[journal.entries.length - 1];
  journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1, tag });
  writeFileSync(journalPath, JSON.stringify(journal));
  return folder;
}

function storedSecret(path: string): string {
  const client = new Database(path, { readonly: true, fileMustExist: true });
  try {
    return (client.prepare("SELECT value FROM meta WHERE key = ?").get(META_KEYS.sessionSecret) as { value: string }).value;
  } finally {
    client.close();
  }
}

/** Saves one more item the way the running app does, through its WAL-mode connection. */
async function addItem(path: string): Promise<void> {
  const db = openDatabase(path, { create: false, journal: "wal" });
  const raw = {
    submissionId: randomUUID(),
    message: "The checkout page froze.",
    name: "Ada Lin",
    email: "ada@example.org",
    rating: "",
    channel: "",
  };
  expect(await intake(db, raw)).toMatchObject({ status: "saved" });
  db.$client.close();
}

/** A real -wal, -shm and hot -journal of another file, left beside `path` with no file there. */
function orphanSidecars(path: string): void {
  const walSource = join(dir, "wal-source.db");
  const walWriter = new Database(walSource);
  walWriter.pragma("journal_mode = WAL");
  walWriter.exec("CREATE TABLE notes (body TEXT); INSERT INTO notes VALUES ('left behind')");
  copyFileSync(`${walSource}-wal`, `${path}-wal`);
  copyFileSync(`${walSource}-shm`, `${path}-shm`);
  walWriter.close();

  const journalSource = join(dir, "journal-source.db");
  migratedFile(journalSource);
  const journalWriter = new Database(journalSource, { fileMustExist: true });
  journalWriter.pragma("cache_size = 1");
  journalWriter.exec("BEGIN");
  const insert = journalWriter.prepare("INSERT INTO meta (key, value) VALUES (?, ?)");
  for (let row = 0; row < SPILL_ROWS; row++) insert.run(`filler-${row}`, "x".repeat(SPILL_ROW_BYTES));
  copyFileSync(`${journalSource}-journal`, `${path}-journal`);
  journalWriter.exec("ROLLBACK");
  journalWriter.close();
  rmSync(walSource);
  rmSync(journalSource);
}

describe("ensureDatabase", () => {
  let path: string;

  beforeEach(() => {
    path = join(dir, DATA_FILE);
  });

  it("keeps a complete file, with an item added since, and loads nothing into it again", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    await addItem(path);

    expect(await ensureDatabase(path)).toBe("kept");
    expect(itemCount(path)).toBe(SEED_ITEMS.length + 1);
    expect(loadSeed).toHaveBeenCalledTimes(1);
  });

  it("brings a kept file up to the latest migration, keeping its items and gaining the stock surveys with the follow-up survey off", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    await addItem(path);
    forgetSurveyAndGuardMigrations(path);
    expect(itemGuards(path)).toEqual([]);

    expect(await ensureDatabase(path)).toBe("kept");
    expect(itemGuards(path)).toEqual(ITEM_GUARDS);
    expect(itemCount(path)).toBe(SEED_ITEMS.length + 1);
    expect(countRows(path, "surveys")).toBe(3);
    expect(enabledSetting(path)).toEqual([0]);
    expect([countRows(path, "survey_sends"), countRows(path, "survey_responses")]).toEqual([0, 0]);
  });

  it("keeps a file whose pending migration an overlapping start applied after this one looked", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    forgetSurveyAndGuardMigrations(path);
    const prepare = Database.prototype.prepare;
    let overtaken = false;
    // The other start migrates after this one read the last applied migration, before its BEGIN.
    const spy = vi.spyOn(Database.prototype, "prepare").mockImplementation(function (this: Database.Database, source) {
      if (source === "BEGIN" && !overtaken) {
        overtaken = true;
        const other = openDatabase(path, { create: false, journal: "wal" });
        migrate(other, { migrationsFolder: MIGRATIONS_FOLDER });
        other.$client.close();
      }
      return prepare.call(this, source);
    });
    onTestFinished(() => spy.mockRestore());

    expect(await ensureDatabase(path)).toBe("kept");
    expect(overtaken).toBe(true);
    expect(itemGuards(path)).toEqual(ITEM_GUARDS);
    expect(countRows(path, "__drizzle_migrations")).toBe(readdirSync(MIGRATIONS_FOLDER).filter((name) => name.endsWith(".sql")).length);
  });

  it("brings a kept file with cases through a migration that rebuilds the items table, keeping every row", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    await addItem(path);
    const cases = countRows(path, "cases");
    expect(cases).toBeGreaterThan(0);
    const folder = migrationsWithItemRebuild(path);
    expect(readFileSync(join(folder, "9999_item_rebuild.sql"), "utf8")).toContain("DROP TABLE `feedback_items`");

    expect(await ensureDatabase(path, { migrationsFolder: folder })).toBe("kept");
    expect(countRows(path, "__drizzle_migrations")).toBe(readdirSync(folder).filter((name) => name.endsWith(".sql")).length);
    expect(itemCount(path)).toBe(SEED_ITEMS.length + 1);
    expect(countRows(path, "cases")).toBe(cases);
    expect(itemGuards(path)).toEqual(ITEM_GUARDS);
  });

  it.each<[string, (path: string) => string, string[]]>([
    [
      "a migration that rebuilds the items table without them",
      (path) => {
        const folder = migrationsWithItemRebuild(path, { guards: false });
        const rebuild = readFileSync(join(folder, "9999_item_rebuild.sql"), "utf8");
        expect(rebuild).toContain("DROP TABLE `feedback_items`");
        expect(rebuild).not.toContain("TRIGGER");
        return folder;
      },
      ITEM_GUARDS,
    ],
    ...ITEM_GUARDS.map((guard): [string, (path: string) => string, string[]] => [
      `${guard} dropped, with no migration pending`,
      (path) => {
        const client = new Database(path, { fileMustExist: true });
        client.exec(`DROP TRIGGER ${guard}`);
        client.close();
        return MIGRATIONS_FOLDER;
      },
      [guard],
    ]),
  ])("refuses a kept file that lost item guards through %s, naming it and them, keeping its rows and migrations", async (_, make, missing) => {
    expect(await ensureDatabase(path)).toBe("created");
    await addItem(path);
    const cases = countRows(path, "cases");
    const folder = make(path);

    await expect(ensureDatabase(path, { migrationsFolder: folder })).rejects.toThrow(
      new Error(
        `The data file ${path} has lost its item guards (${missing.join(", ")}) that stop feedback items being changed or deleted; ` +
          "any migration applied to it just now was kept. Move it aside, with any -wal, -shm or -journal file next to it, to start a new one.",
      ),
    );
    expect(existsSync(path)).toBe(true);
    expect(countRows(path, "__drizzle_migrations")).toBe(readdirSync(folder).filter((name) => name.endsWith(".sql")).length);
    expect(itemCount(path)).toBe(SEED_ITEMS.length + 1);
    expect(countRows(path, "cases")).toBe(cases);
    expect(itemGuards(path)).toEqual(ITEM_GUARDS.filter((guard) => !missing.includes(guard)));
  });

  it("refuses a kept file whose upgrade fails, naming it and the cause, its migration rolled back", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    // Only the delete guard stays, so the item-guard migration makes the update guard, then fails, every attempt;
    // the survey migration rolls back with it.
    forgetSurveyAndGuardMigrations(path, ["feedback_items_no_delete"]);
    const applied = countRows(path, "__drizzle_migrations");

    await expect(ensureDatabase(path)).rejects.toThrow(
      `The data file ${path} could not be brought up to the latest migration (trigger feedback_items_no_delete already exists); its migration was rolled back.`,
    );
    expect(countRows(path, "__drizzle_migrations")).toBe(applied);
    expect(itemGuards(path)).toEqual(["feedback_items_no_delete"]);
    expect(itemCount(path)).toBe(SEED_ITEMS.length);
  });

  it.each<[string, (path: string) => Promise<void>]>([
    ["a new file", async () => undefined],
    ["a kept file", async (file) => {
      expect(await ensureDatabase(file)).toBe("created");
      forgetSurveyAndGuardMigrations(file);
    }],
  ])("names the real cause when SQLite has itself ended the migration's transaction, for %s", async (_, prepareFile) => {
    await prepareFile(path);
    const prepare = Database.prototype.prepare;
    // A full disk can end the transaction inside SQLite, so the migrator's own ROLLBACK finds none open.
    const spy = vi.spyOn(Database.prototype, "prepare").mockImplementation(function (this: Database.Database, source) {
      if (source.startsWith('INSERT INTO "__drizzle_migrations"')) {
        this.exec("ROLLBACK");
        throw new Error("database or disk is full");
      }
      return prepare.call(this, source);
    });
    onTestFinished(() => spy.mockRestore());

    const failure: unknown = await ensureDatabase(path).catch((error: unknown) => error);

    const said = failureText(failure);
    expect(said).toContain("database or disk is full");
    expect(said).not.toContain("ROLLBACK");
  });

  it("refuses a kept file whose rows cannot be checked after its upgrade, keeping the migration it ran once", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    forgetSurveyAndGuardMigrations(path);
    const { prepare, pragma } = Database.prototype;
    let begins = 0;
    const prepareSpy = vi.spyOn(Database.prototype, "prepare").mockImplementation(function (this: Database.Database, source) {
      if (source === "BEGIN") begins++;
      return prepare.call(this, source);
    });
    const pragmaSpy = vi.spyOn(Database.prototype, "pragma").mockImplementation(function (this: Database.Database, source, options) {
      if (source === "foreign_key_check") throw new Error("the check stopped");
      return pragma.call(this, source, options);
    });
    onTestFinished(() => {
      prepareSpy.mockRestore();
      pragmaSpy.mockRestore();
    });

    await expect(ensureDatabase(path)).rejects.toThrow(
      new Error(
        `The data file ${path} could not be checked for rows that point at missing rows (the check stopped); ` +
          "any migration applied to it just now was kept. Start again to check it once more, or move it aside, " +
          "with any -wal, -shm or -journal file next to it, to start a new one.",
      ),
    );
    expect(begins).toBe(1);
    expect(itemGuards(path)).toEqual(ITEM_GUARDS);
  });

  it("refuses a kept file it cannot open for its upgrade while another connection reads it, naming it, left as it is", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    const bytes = readFileSync(path);
    expect(JOURNAL_MODE_BYTES.map((at) => bytes[at])).toEqual([ROLLBACK_JOURNAL_MODE, ROLLBACK_JOURNAL_MODE]);
    const reader = new Database(path, { readonly: true, fileMustExist: true });
    reader.exec("BEGIN");
    reader.prepare("SELECT count(*) FROM meta").get();
    // No wait on the reader, so the switch to WAL fails at once instead of after the busy timeout.
    const { pragma } = Database.prototype;
    const spy = vi.spyOn(Database.prototype, "pragma").mockImplementation(function (this: Database.Database, source, options) {
      return pragma.call(this, source.startsWith("busy_timeout") ? "busy_timeout = 0" : source, options);
    });
    onTestFinished(() => {
      spy.mockRestore();
      reader.close();
    });

    await expect(ensureDatabase(path)).rejects.toThrow(
      new Error(
        `The data file ${path} could not be opened to bring it up to the latest migration (database is locked); ` +
          "it was left as it is.",
      ),
    );
    expect(readFileSync(path).equals(bytes)).toBe(true);
  });

  it("refuses a kept file holding a case whose item is missing, naming it, and loads nothing", async () => {
    expect(await ensureDatabase(path)).toBe("created");
    const client = new Database(path, { fileMustExist: true });
    client.pragma("foreign_keys = OFF");
    client.exec("INSERT INTO cases (number, item_number) SELECT max(number) + 1, -1 FROM cases");
    client.close();
    const cases = countRows(path, "cases");

    await expect(ensureDatabase(path)).rejects.toThrow(`The data file ${path} has rows in cases that point at missing rows`);
    expect(countRows(path, "cases")).toBe(cases);
    expect(loadSeed).toHaveBeenCalledTimes(1);
  });

  it("replaces a create a crash interrupted part way through the seed with a full seed", async () => {
    migratedFile(`${path}${LEFTOVER_STAGING}`);
    await addItem(`${path}${LEFTOVER_STAGING}`);

    expect(await ensureDatabase(path)).toBe("created");
    expect(itemCount(path)).toBe(SEED_ITEMS.length);
    expect(readdirSync(dir)).toEqual([DATA_FILE]);
  });

  it.each<[string, (path: string) => void]>([
    ["a file that is not SQLite", (path) => writeFileSync(path, NOT_SQLITE)],
    [
      "a rollback-journal SQLite file with no seed_complete row",
      (path) => {
        migratedFile(path);
        const header = readFileSync(path);
        expect(JOURNAL_MODE_BYTES.map((at) => header[at])).toEqual([ROLLBACK_JOURNAL_MODE, ROLLBACK_JOURNAL_MODE]);
      },
    ],
  ])("refuses %s, naming it, keeping its bytes and starting no seed", async (_, make) => {
    make(path);
    const bytes = readFileSync(path);

    await expect(ensureDatabase(path)).rejects.toThrow(path);
    expect(readFileSync(path).equals(bytes)).toBe(true);
    expect(readdirSync(dir)).toEqual([DATA_FILE]);
    expect(loadSeed).not.toHaveBeenCalled();
  });

  it("refuses a WAL-mode SQLite file with no seed_complete row, keeping its bytes and its -wal's", async () => {
    const source = join(dir, "wal-writer.db");
    const writer = openDatabase(source, { create: true, journal: "wal" });
    migrate(writer, { migrationsFolder: MIGRATIONS_FOLDER });
    copyFileSync(source, path);
    copyFileSync(`${source}-wal`, `${path}-wal`);
    writer.$client.close();
    const bytes = readFileSync(path);
    const wal = readFileSync(`${path}-wal`);
    expect(JOURNAL_MODE_BYTES.map((at) => bytes[at])).toEqual([WAL_MODE, WAL_MODE]);
    expect(wal.length).toBeGreaterThan(WAL_HEADER_BYTES);

    await expect(ensureDatabase(path)).rejects.toThrow(path);
    expect(readFileSync(path).equals(bytes)).toBe(true);
    expect(readFileSync(`${path}-wal`).equals(wal)).toBe(true);
    expect(loadSeed).not.toHaveBeenCalled();
  });

  it("publishes nothing at the path when the seed fails part way", async () => {
    vi.mocked(loadSeed).mockRejectedValueOnce(new Error("the seed stopped"));

    await expect(ensureDatabase(path)).rejects.toThrow("the seed stopped");
    expect(existsSync(path)).toBe(false);
  });

  it("removes another file's -wal, -shm and -journal left at a missing path before it creates", async () => {
    orphanSidecars(path);
    expect(statSync(`${path}-wal`).size).toBeGreaterThan(WAL_HEADER_BYTES);

    expect(await ensureDatabase(path)).toBe("created");
    expect(readdirSync(dir)).toEqual([DATA_FILE]);
    expect(itemCount(path)).toBe(SEED_ITEMS.length);
  });

  it("keeps a file that appeared at the path during the seed, unchanged, and discards its own", async () => {
    let appeared = Buffer.alloc(0);
    vi.mocked(loadSeed).mockImplementationOnce(async (db, now) => {
      migratedFile(path, true);
      appeared = readFileSync(path);
      await realLoadSeed(db, now);
    });

    expect(await ensureDatabase(path)).toBe("kept");
    expect(appeared.length).toBeGreaterThan(0);
    expect(readFileSync(path).equals(appeared)).toBe(true);
    expect(readdirSync(dir)).toEqual([DATA_FILE]);
  });

  it("refuses a foreign file that appeared at the path during the seed, unchanged, and discards its own", async () => {
    vi.mocked(loadSeed).mockImplementationOnce(async (db, now) => {
      writeFileSync(path, NOT_SQLITE);
      await realLoadSeed(db, now);
    });

    await expect(ensureDatabase(path)).rejects.toThrow(path);
    expect(readFileSync(path, "utf8")).toBe(NOT_SQLITE);
    expect(readdirSync(dir)).toEqual([DATA_FILE]);
  });

  it("writes each created file its own random 32-byte session secret", async () => {
    const other = join(dir, "other.db");
    await ensureDatabase(path);
    await ensureDatabase(other);

    const secrets = [path, other].map(storedSecret);
    for (const secret of secrets) {
      expect(Buffer.from(secret, "base64url")).toHaveLength(SECRET_BYTES);
      expect(Buffer.from(secret, "base64url").toString("base64url")).toBe(secret);
    }
    expect(secrets[0]).not.toBe(secrets[1]);
  });

  it("fails a start whose copy an overlapping start swept away; the other publishes its full seed", async () => {
    let openGate = () => {};
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    let later: Promise<SetupOutcome> | undefined;
    vi.mocked(loadSeed)
      .mockImplementationOnce(async (db, now) => {
        await realLoadSeed(db, now);
        // The later start sweeps and stages as this one closes its copy: after its last write, before its publish.
        const close = db.$client.close.bind(db.$client);
        vi.spyOn(db.$client, "close").mockImplementationOnce(() => {
          close();
          later = ensureDatabase(path);
          return db.$client;
        });
      })
      .mockImplementationOnce(async (db, now) => {
        await gate;
        await realLoadSeed(db, now);
      });

    await expect(ensureDatabase(path)).rejects.toThrow(/ENOENT/);
    openGate();
    expect(await later).toBe("created");
    expect(hasSeedComplete(path)).toBe(true);
    expect(itemCount(path)).toBe(SEED_ITEMS.length);
    expect(readdirSync(dir)).toEqual([DATA_FILE]);
  });

  it("resets another path: deletes the file and its leftovers, keeps its neighbours, then creates", async () => {
    const e2e = join(dir, "e2e.db");
    await ensureDatabase(e2e);
    await addItem(e2e);
    const staging = `e2e.db${LEFTOVER_STAGING}`;
    const leftovers = ["e2e.db-wal", "e2e.db-shm", "e2e.db-journal", staging, `${staging}-journal`];
    for (const name of leftovers) writeFileSync(join(dir, name), "leftover");
    const neighbours = ["echoboard.db", "e2e.db.bak"];
    for (const name of neighbours) writeFileSync(join(dir, name), `neighbour ${name}`);

    expect(await ensureDatabase(e2e, { fresh: true })).toBe("created");
    expect(readdirSync(dir).sort()).toEqual(["e2e.db", ...neighbours].sort());
    for (const name of neighbours) expect(readFileSync(join(dir, name), "utf8")).toBe(`neighbour ${name}`);
    expect(itemCount(e2e)).toBe(SEED_ITEMS.length);
  });
});

describe("a reset of the default data file", () => {
  const DECOY = "decoy data file";
  // A volume that ignores case finds the temp folder under its upper-cased name too.
  const IGNORES_CASE = existsSync(tmpdir().toUpperCase());
  // Each alias is also aimed at the -wal: not the default file itself, so only the real-path compare refuses it.
  const SIBLINGS = ["", "-wal"];
  const DEFAULT_FILES = ["echoboard.db", "echoboard.db-wal"];

  beforeEach(() => {
    mkdirSync(join(dir, ".data", "inner"), { recursive: true });
    for (const name of DEFAULT_FILES) writeFileSync(join(dir, ".data", name), DECOY);
    symlinkSync(join(dir, ".data"), join(dir, "alias"));
    symlinkSync(join(dir, ".data", "inner"), join(dir, "inner-link"));
    process.chdir(dir);
  });

  /** The reset of `path` throws before any seed, and the default file and its -wal, read through any link, keep their decoy text. */
  async function expectRefused(path: string, opts: { root?: string } = {}): Promise<void> {
    await expect(ensureDatabase(path, { ...opts, fresh: true })).rejects.toThrow(/default data file/);
    for (const name of DEFAULT_FILES) expect(readFileSync(join(dir, ".data", name), "utf8")).toBe(DECOY);
    expect(loadSeed).not.toHaveBeenCalled();
  }

  it.each<[string, (home: string) => string]>([
    ["as written", () => ".data/echoboard.db"],
    ["by an absolute path through the temp folder as named", (home) => join(home, ".data", "echoboard.db")],
    ["through a symlink to its folder", () => "alias/echoboard.db"],
    ["through a symlink to a folder inside its folder, then ..", () => "inner-link/../echoboard.db"],
  ])("is refused %s, as is its -wal, and both are untouched", async (_, pathFrom) => {
    expect(realpathSync(process.cwd())).toBe(realpathSync(dir));
    expect(resolve("inner-link/..")).toBe(resolve("."));

    for (const sibling of SIBLINGS) await expectRefused(`${pathFrom(dir)}${sibling}`);
  });

  it.skipIf(!IGNORES_CASE).each([".data/ECHOBOARD.DB", ".DATA/ECHOBOARD.DB"])(
    "is refused through the case alias %s, as is its -wal, and both are untouched",
    async (alias) => {
      expect(existsSync(alias)).toBe(true);

      for (const sibling of SIBLINGS) await expectRefused(`${alias}${sibling}`);
    },
  );

  it("is refused at the file the default links to, as is that file's -wal, and both are untouched", async () => {
    const target = join(dir, "elsewhere.db");
    writeFileSync(target, DECOY);
    rmSync(join(dir, ".data", "echoboard.db"));
    symlinkSync(target, join(dir, ".data", "echoboard.db"));
    expect(realpathSync(".data/echoboard.db")).toBe(realpathSync(target));

    for (const sibling of SIBLINGS) await expectRefused(`${target}${sibling}`);
  });

  it("is refused as written while the default file is absent, and makes none", async () => {
    rmSync(join(dir, ".data", "echoboard.db"));

    await expect(ensureDatabase(".data/echoboard.db", { fresh: true })).rejects.toThrow(/default data file/);
    expect(existsSync(".data/echoboard.db")).toBe(false);
    expect(loadSeed).not.toHaveBeenCalled();
  });

  it("is refused through a case alias while the default file is absent, as are its sidecars and staging copy", async () => {
    rmSync(join(dir, ".data", "echoboard.db"));

    // A volume that ignores case also reads the long s (U+017F) as s, which lower-casing alone keeps.
    const longS = ["-\u017fhm", LEFTOVER_STAGING.replace("s", "\u017f")];
    for (const sibling of ["", "-wal", LEFTOVER_STAGING, ...longS]) {
      const alias = join(dir, `.data/ECHOBOARD.db${sibling}`);
      await expect(ensureDatabase(alias, { fresh: true, root: dir })).rejects.toThrow(/default data file/);
    }
    expect(readdirSync(join(dir, ".data")).sort()).toEqual(["echoboard.db-wal", "inner"]);
    expect(readFileSync(join(dir, ".data", "echoboard.db-wal"), "utf8")).toBe(DECOY);
    expect(loadSeed).not.toHaveBeenCalled();
  });

  // A volume that ignores case (HFS+) also drops these from names; APFS keeps them.
  it.each([
    ["U+200C", "\u200c"],
    ["U+200F", "\u200f"],
    ["U+202A", "\u202a"],
    ["U+202E", "\u202e"],
    ["U+206A", "\u206a"],
    ["U+206F", "\u206f"],
    ["U+FEFF", "\ufeff"],
  ])("is refused through a name holding %s, which such a volume ignores, while the default file is absent", async (_, ignored) => {
    rmSync(join(dir, ".data", "echoboard.db"));

    const alias = join(dir, `.data/echo${ignored}board.db`);
    await expect(ensureDatabase(alias, { fresh: true, root: dir })).rejects.toThrow(/default data file/);
    expect(readdirSync(join(dir, ".data")).sort()).toEqual(["echoboard.db-wal", "inner"]);
    expect(readFileSync(join(dir, ".data", "echoboard.db-wal"), "utf8")).toBe(DECOY);
    expect(loadSeed).not.toHaveBeenCalled();
  });

  it("is refused at a hard link to the default file, and that file is untouched", async () => {
    linkSync(join(dir, ".data", "echoboard.db"), join(dir, "hard.db"));
    expect(statSync("hard.db").ino).toBe(statSync(".data/echoboard.db").ino);

    await expectRefused("hard.db");
  });

  it("is refused at a staging copy of the default file, and both are untouched", async () => {
    const staging = `.data/echoboard.db${LEFTOVER_STAGING}`;
    writeFileSync(staging, DECOY);

    await expectRefused(staging);
    expect(readFileSync(staging, "utf8")).toBe(DECOY);
  });

  it("is refused from another working directory when aimed at the root's default file", async () => {
    mkdirSync(join(dir, "scripts"));
    process.chdir(join(dir, "scripts"));
    expect(resolve(".data/echoboard.db")).not.toBe(resolve("../.data/echoboard.db"));

    await expectRefused("../.data/echoboard.db", { root: dir });
  });
});
