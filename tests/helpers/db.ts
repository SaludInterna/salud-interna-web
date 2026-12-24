import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

/**
 * Loads `.env.test.local` (created from local Docker Supabase in Phase B).
 */
export function loadTestEnv(cwd = process.cwd()) {
  const testEnvPath = path.resolve(cwd, ".env.test.local");
  if (fs.existsSync(testEnvPath)) {
    dotenv.config({ path: testEnvPath, override: true });
  }
}

/**
 * Safety guard preventing destructive test resets or test seeding from ever
 * executing against a hosted/remote Supabase project.
 */
export function assertLocalTestDatabaseUrl(url: string | undefined): string {
  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL in test environment (.env.test.local)."
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid NEXT_PUBLIC_SUPABASE_URL for tests: "${url}"`);
  }

  if (!LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `Refusing to run test database operations against non-local host "${parsed.hostname}". Configure .env.test.local with local Docker Supabase (127.0.0.1).`
    );
  }

  return url;
}

/**
 * Creates a local-only Supabase admin client for integration/E2E seeding and cleanup.
 */
export function createTestAdminClient() {
  loadTestEnv();
  const url = assertLocalTestDatabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error(
      "Missing SUPABASE_SECRET_KEY in .env.test.local for test admin client."
    );
  }

  return createClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Creates a local-only Supabase anon/publishable client for RLS testing.
 */
export function createTestAnonClient() {
  loadTestEnv();
  const url = assertLocalTestDatabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.test.local for test anon client."
    );
  }

  return createClient<Database>(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
