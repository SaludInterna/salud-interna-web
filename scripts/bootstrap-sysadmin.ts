/**
 * One-time CLI script to bootstrap the initial Sysadmin account.
 * Never exposed as an HTTP endpoint. Uses SUPABASE_SECRET_KEY directly.
 *
 * Usage:
 *   npm run bootstrap:sysadmin -- --email luisrrjjcc@gmail.com
 *   npm run bootstrap:sysadmin -- --email luisrrjjcc@gmail.com --env .env.local
 *   npm run bootstrap:sysadmin -- --email luisrrjjcc@gmail.com --env .env.test.local --password "StrongPassword123!"
 */
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";

interface CliOptions {
  email: string;
  envFile: string;
  password?: string;
  fullName?: string;
}

function parseArgs(argv: string[]): CliOptions {
  const args = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`Missing value for option --${key}`);
      }
      args.set(key, next);
      i += 1;
    }
  }

  const rawEmail = args.get("email")?.trim().toLowerCase();
  if (!rawEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rawEmail)) {
    throw new Error(
      "Provide a valid email via --email (e.g., npm run bootstrap:sysadmin -- --email luisrrjjcc@gmail.com)"
    );
  }

  const defaultEnv = fs.existsSync(path.resolve(process.cwd(), ".env.local"))
    ? ".env.local"
    : ".env.test.local";

  return {
    email: rawEmail,
    envFile: args.get("env") ?? defaultEnv,
    password: args.get("password"),
    fullName: args.get("name"),
  };
}

async function findAuthUserByEmail(
  admin: ReturnType<typeof createClient<Database>>,
  email: string
) {
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Failed to list Supabase Auth users: ${error.message}`);
    }
    const found = data.users.find(
      (user) => user.email?.toLowerCase() === email
    );
    if (found) {
      return found;
    }
    if (data.users.length < perPage) {
      return null;
    }
    page += 1;
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const resolvedEnvPath = path.resolve(process.cwd(), options.envFile);

  if (!fs.existsSync(resolvedEnvPath)) {
    throw new Error(`Environment file not found: ${resolvedEnvPath}`);
  }

  dotenv.config({ path: resolvedEnvPath, override: true, quiet: true });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      `Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in ${options.envFile}`
    );
  }

  const host = new URL(url).host;
  console.log(`Target Supabase host: ${host} (loaded from ${options.envFile})`);

  const admin = createClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let user = await findAuthUserByEmail(admin, options.email);

  if (!user) {
    if (options.password) {
      const { data, error } = await admin.auth.admin.createUser({
        email: options.email,
        password: options.password,
        email_confirm: true,
        user_metadata: options.fullName
          ? { full_name: options.fullName }
          : undefined,
      });
      if (error || !data.user) {
        throw new Error(
          `Failed to create Sysadmin user: ${error?.message ?? "unknown error"}`
        );
      }
      user = data.user;
      console.log(`Created new Auth user for ${options.email} with password.`);
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email: options.email,
        email_confirm: true,
        user_metadata: options.fullName
          ? { full_name: options.fullName }
          : undefined,
      });
      if (error || !data.user) {
        throw new Error(
          `Failed to create Sysadmin user: ${error?.message ?? "unknown error"}`
        );
      }
      user = data.user;
      console.log(
        `Created confirmed Auth user for ${options.email} (ready for Google OAuth or password recovery).`
      );
    }
  } else {
    // Ensure existing user is unbanned
    const { error: unbanErr } = await admin.auth.admin.updateUserById(user.id, {
      ban_duration: "none",
    });
    if (unbanErr) {
      throw new Error(`Failed to ensure user is unbanned: ${unbanErr.message}`);
    }
    console.log(`Found existing Auth user for ${options.email}.`);
  }

  const { error: upsertError } = await admin.from("staff_profiles").upsert(
    {
      id: user.id,
      email: options.email,
      role: "sysadmin",
      status: "active",
      ...(options.fullName ? { full_name: options.fullName } : {}),
    },
    { onConflict: "id" }
  );

  if (upsertError) {
    throw new Error(
      `Failed to promote staff_profiles row: ${upsertError.message}`
    );
  }

  console.log(
    `Success: ${options.email} is now an active sysadmin in staff_profiles.`
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
