import "server-only";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/domain/api";
import {
  getHomeRouteForStaff,
  type StaffRole,
  type StaffStatus,
} from "@/lib/auth/routing";

export type StaffProfileRow =
  Database["public"]["Tables"]["staff_profiles"]["Row"];

export interface AuthContext {
  userId: string;
  email: string;
  profile: StaffProfileRow | null;
  role: StaffRole;
  status: StaffStatus;
}

/**
 * Resolves the authenticated Supabase user and their `staff_profiles` row
 * using the request's JWT (RLS-enforced). Returns null when unauthenticated.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("staff_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: profile?.email ?? user.email ?? "",
    profile: profile ?? null,
    role: (profile?.role as StaffRole) ?? null,
    status: (profile?.status as StaffStatus) ?? "pending",
  };
}

/**
 * Page guard for active Doctor routes (/, /pacientes/*, /configuracion).
 */
export async function requireActiveDoctorPage(): Promise<AuthContext> {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.status !== "active" || auth.role === null) {
    redirect("/acceso-pendiente");
  }
  if (auth.role !== "doctor") {
    redirect("/admin/usuarios");
  }
  return auth;
}

/**
 * Page guard for active Sysadmin routes (/admin/usuarios).
 */
export async function requireActiveSysadminPage(): Promise<AuthContext> {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.status !== "active" || auth.role === null) {
    redirect("/acceso-pendiente");
  }
  if (auth.role !== "sysadmin") {
    redirect("/");
  }
  return auth;
}

/**
 * Page guard for `/acceso-pendiente` (only pending or deactivated signed-in users).
 */
export async function requirePendingOrDeactivatedPage(): Promise<AuthContext> {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }
  if (auth.status === "active" && auth.role !== null) {
    redirect(getHomeRouteForStaff(auth.role, auth.status));
  }
  return auth;
}

export type ApiGuardResult =
  | { ok: true; auth: AuthContext }
  | { ok: false; response: NextResponse };

/**
 * Route Handler guard for Doctor-only clinical API endpoints.
 * Explicitly blocks sysadmin, pending, deactivated, and unauthenticated callers.
 */
export async function requireActiveDoctorApi(): Promise<ApiGuardResult> {
  const auth = await getAuthContext();
  if (!auth) {
    return {
      ok: false,
      response: apiError(
        "UNAUTHORIZED",
        "Debe iniciar sesión para acceder a este recurso.",
        401
      ),
    };
  }
  if (auth.status !== "active" || auth.role === null) {
    return {
      ok: false,
      response: apiError(
        "ACCOUNT_INACTIVE",
        "Su cuenta no se encuentra activa.",
        403
      ),
    };
  }
  if (auth.role !== "doctor") {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN_CLINICAL_DATA",
        "No tiene permisos para acceder a datos clínicos.",
        403
      ),
    };
  }
  return { ok: true, auth };
}

/**
 * Route Handler guard for Sysadmin-only API endpoints (`/api/admin/*`).
 */
export async function requireActiveSysadminApi(): Promise<ApiGuardResult> {
  const auth = await getAuthContext();
  if (!auth) {
    return {
      ok: false,
      response: apiError(
        "UNAUTHORIZED",
        "Debe iniciar sesión para acceder a este recurso.",
        401
      ),
    };
  }
  if (auth.status !== "active" || auth.role === null) {
    return {
      ok: false,
      response: apiError(
        "ACCOUNT_INACTIVE",
        "Su cuenta no se encuentra activa.",
        403
      ),
    };
  }
  if (auth.role !== "sysadmin") {
    return {
      ok: false,
      response: apiError(
        "FORBIDDEN",
        "No tiene permisos para administrar usuarios.",
        403
      ),
    };
  }
  return { ok: true, auth };
}
