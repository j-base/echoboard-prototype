import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The end-to-end run builds into its own folder so it never overwrites the production build that `npm start` serves.
  distDir: process.env.ECHOBOARD_DIST_DIR || ".next",
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["better-sqlite3"],
  // The dev badge is the framework's own mark; the demo shows only Echoboard's.
  devIndicators: false,
  // `next dev` would otherwise write an AGENTS.md into the checkout on every start.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
