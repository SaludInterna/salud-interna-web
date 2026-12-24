import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
