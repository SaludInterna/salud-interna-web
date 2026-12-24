import { afterEach, describe, expect, it } from "vitest";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { assertLocalTestDatabaseUrl } from "../helpers/db";

const ORIGINAL_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ORIGINAL_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

afterEach(() => {
  if (ORIGINAL_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_URL = ORIGINAL_URL;
  }

  if (ORIGINAL_KEY === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = ORIGINAL_KEY;
  }
});

describe("getPublicSupabaseEnv", () => {
  it("returns configured public Supabase URL and publishable key", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";

    expect(getPublicSupabaseEnv()).toEqual({
      url: "http://127.0.0.1:54321",
      publishableKey: "sb_publishable_test",
    });
  });

  it("throws when required public Supabase variables are missing", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    expect(() => getPublicSupabaseEnv()).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL/
    );
  });
});

describe("assertLocalTestDatabaseUrl", () => {
  it("accepts loopback URLs for local Docker Supabase", () => {
    expect(assertLocalTestDatabaseUrl("http://127.0.0.1:54321")).toBe(
      "http://127.0.0.1:54321"
    );
    expect(assertLocalTestDatabaseUrl("http://localhost:54321")).toBe(
      "http://localhost:54321"
    );
  });

  it("rejects remote hosted Supabase URLs to protect production data", () => {
    expect(() =>
      assertLocalTestDatabaseUrl("https://abcdefg.supabase.co")
    ).toThrow(/non-local host/);
  });

  it("rejects empty or malformed URLs", () => {
    expect(() => assertLocalTestDatabaseUrl(undefined)).toThrow(
      /Missing NEXT_PUBLIC_SUPABASE_URL/
    );
    expect(() => assertLocalTestDatabaseUrl("not-a-url")).toThrow(
      /Invalid NEXT_PUBLIC_SUPABASE_URL/
    );
  });
});
