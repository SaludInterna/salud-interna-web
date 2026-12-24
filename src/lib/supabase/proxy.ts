import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

/**
 * Refreshes the Supabase Auth session cookies on incoming requests and
 * attaches privacy/caching headers for public patient plan links.
 * Role-based routing rules are added in Phase 2 once auth screens exist.
 */
export async function updateSupabaseSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  if (request.nextUrl.pathname.startsWith("/plan/")) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    return response;
  }

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        if (request.nextUrl.pathname.startsWith("/plan/")) {
          response.headers.set("Cache-Control", "no-store, max-age=0");
          response.headers.set("X-Robots-Tag", "noindex, nofollow");
        }
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Trigger session validation/refresh without blocking on unreachable auth hosts during offline smoke checks.
  try {
    await supabase.auth.getUser();
  } catch {
    // Downstream server guards enforce authentication strictly in Phase 2+.
  }

  return response;
}
