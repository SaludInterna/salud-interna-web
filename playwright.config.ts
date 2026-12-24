import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { defineConfig, devices } from "@playwright/test";

// Load local Docker Supabase credentials for isolated E2E runs so Playwright
// never touches the hosted Supabase project configured in .env.local.
const testEnvPath = path.resolve(__dirname, ".env.test.local");
const testEnv: Record<string, string> = fs.existsSync(testEnvPath)
  ? dotenv.parse(fs.readFileSync(testEnvPath))
  : {};

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3005);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `npm run dev -- --port ${port} --hostname 127.0.0.1`,
        url: `${baseURL}/login`,
        reuseExistingServer: false,
        timeout: 120_000,
        env: {
          ...testEnv,
          NEXT_DIST_DIR: ".next-playwright",
        },
      },
});
