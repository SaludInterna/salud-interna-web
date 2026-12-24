import { describe, expect, it } from "vitest";
import { assertLocalTestDatabaseUrl } from "../helpers/db";

describe("Integration test harness", () => {
  it("runs in Node environment and enforces local-only Supabase host guard", () => {
    expect(typeof process.versions.node).toBe("string");
    expect(assertLocalTestDatabaseUrl("http://127.0.0.1:54321")).toBe(
      "http://127.0.0.1:54321"
    );
    expect(() =>
      assertLocalTestDatabaseUrl("https://prod-project.supabase.co")
    ).toThrow(/non-local host/);
  });
});
