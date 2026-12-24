import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export type TypedSupabaseClient = SupabaseClient<Database>;

export interface SeededStaffAccount {
  id: string;
  email: string;
  password: string;
  client: TypedSupabaseClient;
}

/**
 * Loads `.env.test.local` (created from local Docker Supabase in Phase B).
 */
export function loadTestEnv(cwd = process.cwd()) {
  const testEnvPath = path.resolve(cwd, ".env.test.local");
  if (fs.existsSync(testEnvPath)) {
    dotenv.config({ path: testEnvPath, override: true, quiet: true });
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
export function createTestAdminClient(): TypedSupabaseClient {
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
export function createTestAnonClient(): TypedSupabaseClient {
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

/**
 * Creates a confirmed local Auth user, updates their staff_profiles role/status,
 * and returns an authenticated Supabase client signed in as that user.
 */
export async function createSeededStaffAccount(options: {
  email: string;
  password?: string;
  role: "doctor" | "sysadmin" | null;
  status: "pending" | "active" | "deactivated";
  fullName?: string;
  specialty?: string;
  colegiadoNumber?: string;
}): Promise<SeededStaffAccount> {
  const admin = createTestAdminClient();
  const password = options.password ?? "TestPass123!";

  const { data: created, error: createErr } =
    await admin.auth.admin.createUser({
      email: options.email,
      password,
      email_confirm: true,
      user_metadata: options.fullName
        ? { full_name: options.fullName }
        : undefined,
    });

  if (createErr || !created.user) {
    throw new Error(
      `Failed to seed auth user ${options.email}: ${createErr?.message ?? "unknown error"}`
    );
  }

  const userId = created.user.id;

  // Trigger on auth.users creates the pending staff_profiles row automatically;
  // update it when a non-default role/status/profile is requested.
  if (
    options.role !== null ||
    options.status !== "pending" ||
    options.fullName !== undefined ||
    options.specialty !== undefined ||
    options.colegiadoNumber !== undefined
  ) {
    const { error: profileErr } = await admin
      .from("staff_profiles")
      .update({
        role: options.role,
        status: options.status,
        full_name: options.fullName ?? null,
        specialty: options.specialty ?? null,
        colegiado_number: options.colegiadoNumber ?? null,
      })
      .eq("id", userId);

    if (profileErr) {
      throw new Error(
        `Failed to configure staff_profiles for ${options.email}: ${profileErr.message}`
      );
    }
  }

  const client = createTestAnonClient();
  const { error: signInErr } = await client.auth.signInWithPassword({
    email: options.email,
    password,
  });

  if (signInErr) {
    throw new Error(
      `Failed to sign in seeded user ${options.email}: ${signInErr.message}`
    );
  }

  return { id: userId, email: options.email, password, client };
}
