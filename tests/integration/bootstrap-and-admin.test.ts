import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  createSeededStaffAccount,
  createTestAdminClient,
  createTestAnonClient,
} from "../helpers/db";

const runTag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

describe("Phase 2 bootstrap script and auth lifecycle integration", () => {
  it("bootstraps a new Sysadmin cleanly via CLI and is idempotent on re-run", async () => {
    const email = `bootstrapped-admin+${runTag}@saludinterna.test`;
    const password = "BootstrapPass123!";

    const output1 = execFileSync(
      "npx",
      [
        "tsx",
        "scripts/bootstrap-sysadmin.ts",
        "--email",
        email,
        "--env",
        ".env.test.local",
        "--password",
        password,
        "--name",
        "Admin Inicial",
      ],
      { encoding: "utf8" }
    );

    expect(output1).toContain("is now an active sysadmin");

    const admin = createTestAdminClient();
    const { data: profile } = await admin
      .from("staff_profiles")
      .select("*")
      .eq("email", email)
      .single();

    expect(profile?.role).toBe("sysadmin");
    expect(profile?.status).toBe("active");
    expect(profile?.full_name).toBe("Admin Inicial");

    // Re-running on an existing account succeeds idempotently
    const output2 = execFileSync(
      "npx",
      [
        "tsx",
        "scripts/bootstrap-sysadmin.ts",
        "--email",
        email,
        "--env",
        ".env.test.local",
      ],
      { encoding: "utf8" }
    );
    expect(output2).toContain("Found existing Auth user");
    expect(output2).toContain("is now an active sysadmin");

    // Bootstrapped sysadmin can sign in via password
    const anon = createTestAnonClient();
    const { data: signInData, error: signInErr } =
      await anon.auth.signInWithPassword({ email, password });
    expect(signInErr).toBeNull();
    expect(signInData.user?.email).toBe(email);
  });

  it("blocks login when a deactivated user is banned in Supabase Auth and restores access on unban", async () => {
    const staff = await createSeededStaffAccount({
      email: `ban-check+${runTag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Prueba Desactivacion",
    });

    const admin = createTestAdminClient();
    const { error: banErr } = await admin.auth.admin.updateUserById(staff.id, {
      ban_duration: "876000h",
    });
    expect(banErr).toBeNull();

    const anon = createTestAnonClient();
    const { error: blockedSignInErr } = await anon.auth.signInWithPassword({
      email: staff.email,
      password: staff.password,
    });
    expect(blockedSignInErr).not.toBeNull();

    const { error: unbanErr } = await admin.auth.admin.updateUserById(
      staff.id,
      {
        ban_duration: "none",
      }
    );
    expect(unbanErr).toBeNull();

    const { error: restoredSignInErr } = await anon.auth.signInWithPassword({
      email: staff.email,
      password: staff.password,
    });
    expect(restoredSignInErr).toBeNull();
  });
});
