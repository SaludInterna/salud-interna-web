import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import {
  resolveRouteDecision,
  type AuthRoutingState,
  type StaffRole,
  type StaffStatus,
} from "@/lib/auth/routing";

function applyPublicPlanHeaders(response: NextResponse, pathname: string) {
  if (pathname.startsWith("/plan/") || pathname.startsWith("/api/public/")) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
}

function copyCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
}

/**
 * Refreshes Supabase Auth session cookies on incoming requests, loads the
 * signed-in user's staff profile status/role, and enforces the access control
 * matrix (backed independently by server guards and PostgreSQL RLS).
 */
export async function updateSupabaseSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  let response = NextResponse.next({ request });
  applyPublicPlanHeaders(response, pathname);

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
        applyPublicPlanHeaders(response, pathname);
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Allow public plan routes and auth callback without blocking on auth lookup
  if (
    pathname.startsWith("/plan/") ||
    pathname.startsWith("/api/public/") ||
    pathname === "/auth/callback" ||
    pathname === "/api/auth/logout"
  ) {
    return response;
  }

  let authState: AuthRoutingState = {
    isAuthenticated: false,
    role: null,
    status: null,
  };

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("staff_profiles")
        .select("role, status")
        .eq("id", user.id)
        .maybeSingle();

      authState = {
        isAuthenticated: true,
        role: (profile?.role as StaffRole) ?? null,
        status: (profile?.status as StaffStatus) ?? "pending",
      };
    }
  } catch {
    authState = { isAuthenticated: false, role: null, status: null };
  }

  const decision = resolveRouteDecision(pathname, authState);

  if (decision.action === "allow") {
    return response;
  }

  if (decision.action === "redirect") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = decision.destination;
    redirectUrl.search = "";
    const redirectResponse = NextResponse.redirect(redirectUrl);
    copyCookies(response, redirectResponse);
    return redirectResponse;
  }

  const errorResponse = NextResponse.json(
    {
      error: {
        code: decision.code,
        message: decision.message,
      },
    },
    { status: decision.status }
  );
  copyCookies(response, errorResponse);
  return errorResponse;
}
