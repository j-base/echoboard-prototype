import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    // A zone behind UTC makes a day read in UTC instead of local time show up as the wrong day.
    env: { TZ: "America/Toronto" },
  },
});
