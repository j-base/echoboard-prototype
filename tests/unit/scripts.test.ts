import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SETUP_STEP = "tsx scripts/setup-db.ts";

const scripts: Record<string, string> = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
).scripts;

describe("package scripts", () => {
  it.each([
    ["dev", `${SETUP_STEP} && next dev --hostname 127.0.0.1`],
    ["start", `${SETUP_STEP} && next start --hostname 127.0.0.1`],
  ])("%s runs the setup step first, then serves on the loopback address only", (name, command) => {
    expect(scripts[name]).toBe(command);
  });
});
