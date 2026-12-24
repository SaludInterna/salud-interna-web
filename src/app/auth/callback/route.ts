import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getHomeRouteForStaff,
  type StaffRole,
  type StaffStatus,
} from "@/lib/auth/routing";

function sanitizeRelativeNext(nextParam: string | null): string | null {
  if (!nextParam) {
    return null;
  }
  if (!nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return null;
  }
  return nextParam;
}

/**
 * Completes OAuth PKCE code exchange, magic links, staff invite links,
 * and password recovery callbacks.
 */
export async function GET(request: NextRequest) {
  const requestUrl = request.nextUrl;
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const safeNext = sanitizeRelativeNext(requestUrl.searchParams.get("next"));

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        new URL("/login?error=auth_callback_failed", request.url)
      );
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) {
      return NextResponse.redirect(
        new URL("/login?error=auth_callback_failed", request.url)
      );
    }
  } else {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback_failed", request.url)
    );
  }

  // Password recovery and invite onboarding route to the password update screen
  if (type === "recovery") {
    return NextResponse.redirect(
      new URL("/auth/recuperar?mode=update", request.url)
    );
  }
  if (type === "invite") {
    return NextResponse.redirect(
      new URL("/auth/recuperar?mode=invite", request.url)
    );
  }
  if (safeNext && safeNext.startsWith("/auth/recuperar")) {
    return NextResponse.redirect(new URL(safeNext, request.url));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL("/login?error=auth_callback_failed", request.url)
    );
  }

  const { data: profile } = await supabase
    .from("staff_profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  const destination = getHomeRouteForStaff(
    (profile?.role as StaffRole) ?? null,
    (profile?.status as StaffStatus) ?? "pending"
  );

  return NextResponse.redirect(new URL(destination, request.url));
}
