import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { failureText } from "@/lib/failure-text";
import { dataFilePath } from "@/server/db/client";
import { ensureDatabase } from "@/server/seed/ensure-database";
import { SEED_ITEMS } from "@/server/seed/seed-items";

// tsx runs this file as CommonJS, which has no top-level await.
async function main(): Promise<void> {
  const path = dataFilePath();
  mkdirSync(dirname(path), { recursive: true });
  const outcome = await ensureDatabase(path, { fresh: process.argv.includes("--fresh") });
  console.log(
    outcome === "kept"
      ? `Data file ${path} kept.`
      : `Data file ${path} created with ${SEED_ITEMS.length} items.`,
  );
}

main().catch((error: unknown) => {
  console.error(`Setup failed: ${failureText(error)}`);
  process.exit(1);
});
