import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv } from "./env";

/**
 * Browser-side Supabase client using the publishable key and active user JWT.
 * All queries are governed strictly by PostgreSQL Row-Level Security (RLS).
 */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  return createBrowserClient<Database>(url, publishableKey);
}
