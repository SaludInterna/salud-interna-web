import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow isolated Playwright E2E servers to run alongside a local `next dev` session
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Prevent Next.js dev server from auto-modifying the repository's AGENTS.md
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
