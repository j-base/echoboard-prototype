import { defineConfig, devices } from "@playwright/test";

const PORT = "3100";
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DIST_DIR = ".next-e2e";

// A build folder left from an earlier run keeps the types of a page since removed, which the
// typecheck then reads, so each run starts from an empty one. Node does the delete, so the same
// command works on any shell.
const CLEAR_BUILD = `node -e "require('node:fs').rmSync('${DIST_DIR}', { recursive: true, force: true })"`;

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "fresh-data", testDir: "e2e/fresh-data", use: { ...devices["Desktop Chrome"] } },
    {
      name: "flows",
      testDir: "e2e/flows",
      dependencies: ["fresh-data"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `${CLEAR_BUILD} && npm run build && npm run db:reset-e2e && npm run start`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { PORT, ECHOBOARD_DB_PATH: ".data/e2e.db", ECHOBOARD_DIST_DIR: DIST_DIR },
  },
});
