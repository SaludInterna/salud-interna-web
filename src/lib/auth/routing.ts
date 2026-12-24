export type StaffRole = "doctor" | "sysadmin" | null;
export type StaffStatus = "pending" | "active" | "deactivated";

export interface AuthRoutingState {
  isAuthenticated: boolean;
  role: StaffRole;
  status: StaffStatus | null;
}

export type RouteDecision =
  | { action: "allow" }
  | { action: "redirect"; destination: string }
  | { action: "json_error"; status: 401 | 403; code: string; message: string };

const PUBLIC_PAGE_PREFIXES = [
  "/login",
  "/auth/callback",
  "/auth/recuperar",
  "/plan/",
];

const PUBLIC_API_PREFIXES = ["/api/public/", "/api/auth/logout"];

const ADMIN_PAGE_PREFIXES = ["/admin"];
const ADMIN_API_PREFIXES = ["/api/admin"];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) =>
      pathname === prefix ||
      pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
  );
}

/**
 * Returns the default landing route for an authenticated user based on role and status.
 */
export function getHomeRouteForStaff(
  role: StaffRole,
  status: StaffStatus | null
): string {
  if (status !== "active") {
    return "/acceso-pendiente";
  }
  if (role === "sysadmin") {
    return "/admin/usuarios";
  }
  if (role === "doctor") {
    return "/";
  }
  return "/acceso-pendiente";
}

/**
 * Pure access control matrix implementing docs/dev/ARCHITECTURE.md Section 2.
 * Used in both Next.js proxy and unit tests.
 */
export function resolveRouteDecision(
  pathname: string,
  auth: AuthRoutingState
): RouteDecision {
  const isApi = pathname === "/api" || pathname.startsWith("/api/");

  if (isApi) {
    if (matchesPrefix(pathname, PUBLIC_API_PREFIXES)) {
      return { action: "allow" };
    }

    if (!auth.isAuthenticated) {
      return {
        action: "json_error",
        status: 401,
        code: "UNAUTHORIZED",
        message: "Debe iniciar sesión para acceder a este recurso.",
      };
    }

    if (auth.status !== "active" || auth.role === null) {
      return {
        action: "json_error",
        status: 403,
        code: "ACCOUNT_INACTIVE",
        message: "Su cuenta no se encuentra activa.",
      };
    }

    if (matchesPrefix(pathname, ADMIN_API_PREFIXES)) {
      if (auth.role !== "sysadmin") {
        return {
          action: "json_error",
          status: 403,
          code: "FORBIDDEN",
          message: "No tiene permisos para administrar usuarios.",
        };
      }
      return { action: "allow" };
    }

    // All other /api/* routes are clinical/doctor routes — strictly forbidden for sysadmin.
    if (auth.role !== "doctor") {
      return {
        action: "json_error",
        status: 403,
        code: "FORBIDDEN_CLINICAL_DATA",
        message: "No tiene permisos para acceder a datos clínicos.",
      };
    }

    return { action: "allow" };
  }

  // Public pages
  if (pathname === "/login") {
    if (auth.isAuthenticated) {
      return {
        action: "redirect",
        destination: getHomeRouteForStaff(auth.role, auth.status),
      };
    }
    return { action: "allow" };
  }

  if (matchesPrefix(pathname, PUBLIC_PAGE_PREFIXES)) {
    return { action: "allow" };
  }

  // Pending / deactivated waiting page
  if (pathname === "/acceso-pendiente") {
    if (!auth.isAuthenticated) {
      return { action: "redirect", destination: "/login" };
    }
    if (auth.status === "active" && auth.role !== null) {
      return {
        action: "redirect",
        destination: getHomeRouteForStaff(auth.role, auth.status),
      };
    }
    return { action: "allow" };
  }

  // Everything else requires authentication and active status
  if (!auth.isAuthenticated) {
    return { action: "redirect", destination: "/login" };
  }

  if (auth.status !== "active" || auth.role === null) {
    return { action: "redirect", destination: "/acceso-pendiente" };
  }

  // Admin pages (/admin/*)
  if (matchesPrefix(pathname, ADMIN_PAGE_PREFIXES)) {
    if (auth.role !== "sysadmin") {
      return { action: "redirect", destination: "/" };
    }
    return { action: "allow" };
  }

  // Clinical pages (/, /pacientes/*, /configuracion, etc.) — active doctor only
  if (auth.role !== "doctor") {
    return { action: "redirect", destination: "/admin/usuarios" };
  }

  return { action: "allow" };
}
