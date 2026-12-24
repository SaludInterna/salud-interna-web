import { describe, expect, it } from "vitest";
import {
  getHomeRouteForStaff,
  resolveRouteDecision,
  type AuthRoutingState,
} from "@/lib/auth/routing";

const UNAUTH: AuthRoutingState = {
  isAuthenticated: false,
  role: null,
  status: null,
};
const PENDING: AuthRoutingState = {
  isAuthenticated: true,
  role: null,
  status: "pending",
};
const DEACTIVATED: AuthRoutingState = {
  isAuthenticated: true,
  role: "doctor",
  status: "deactivated",
};
const DOCTOR: AuthRoutingState = {
  isAuthenticated: true,
  role: "doctor",
  status: "active",
};
const SYSADMIN: AuthRoutingState = {
  isAuthenticated: true,
  role: "sysadmin",
  status: "active",
};

describe("getHomeRouteForStaff", () => {
  it("routes each staff state to its designated home page", () => {
    expect(getHomeRouteForStaff("doctor", "active")).toBe("/");
    expect(getHomeRouteForStaff("sysadmin", "active")).toBe("/admin/usuarios");
    expect(getHomeRouteForStaff(null, "pending")).toBe("/acceso-pendiente");
    expect(getHomeRouteForStaff("doctor", "deactivated")).toBe(
      "/acceso-pendiente"
    );
  });
});

describe("resolveRouteDecision — page access matrix", () => {
  it("allows public pages and redirects unauthenticated users away from protected pages", () => {
    expect(resolveRouteDecision("/login", UNAUTH)).toEqual({ action: "allow" });
    expect(resolveRouteDecision("/auth/recuperar", UNAUTH)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/plan/some-token-value", UNAUTH)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/", UNAUTH)).toEqual({
      action: "redirect",
      destination: "/login",
    });
    expect(resolveRouteDecision("/pacientes", UNAUTH)).toEqual({
      action: "redirect",
      destination: "/login",
    });
    expect(resolveRouteDecision("/admin/usuarios", UNAUTH)).toEqual({
      action: "redirect",
      destination: "/login",
    });
    expect(resolveRouteDecision("/acceso-pendiente", UNAUTH)).toEqual({
      action: "redirect",
      destination: "/login",
    });
  });

  it("confines pending and deactivated users to /acceso-pendiente", () => {
    for (const state of [PENDING, DEACTIVATED]) {
      expect(resolveRouteDecision("/acceso-pendiente", state)).toEqual({
        action: "allow",
      });
      expect(resolveRouteDecision("/login", state)).toEqual({
        action: "redirect",
        destination: "/acceso-pendiente",
      });
      expect(resolveRouteDecision("/", state)).toEqual({
        action: "redirect",
        destination: "/acceso-pendiente",
      });
      expect(resolveRouteDecision("/admin/usuarios", state)).toEqual({
        action: "redirect",
        destination: "/acceso-pendiente",
      });
    }
  });

  it("grants active doctor clinical routes and blocks /admin/*", () => {
    expect(resolveRouteDecision("/", DOCTOR)).toEqual({ action: "allow" });
    expect(resolveRouteDecision("/pacientes/123", DOCTOR)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/configuracion", DOCTOR)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/admin/usuarios", DOCTOR)).toEqual({
      action: "redirect",
      destination: "/",
    });
    expect(resolveRouteDecision("/login", DOCTOR)).toEqual({
      action: "redirect",
      destination: "/",
    });
  });

  it("enforces strict sysadmin privacy by blocking all clinical pages", () => {
    expect(resolveRouteDecision("/admin/usuarios", SYSADMIN)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/", SYSADMIN)).toEqual({
      action: "redirect",
      destination: "/admin/usuarios",
    });
    expect(resolveRouteDecision("/pacientes", SYSADMIN)).toEqual({
      action: "redirect",
      destination: "/admin/usuarios",
    });
    expect(resolveRouteDecision("/configuracion", SYSADMIN)).toEqual({
      action: "redirect",
      destination: "/admin/usuarios",
    });
    expect(resolveRouteDecision("/login", SYSADMIN)).toEqual({
      action: "redirect",
      destination: "/admin/usuarios",
    });
  });
});

describe("resolveRouteDecision — API access matrix", () => {
  it("allows public APIs and returns 401 for unauthenticated protected APIs", () => {
    expect(resolveRouteDecision("/api/public/plans/abc", UNAUTH)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/api/auth/logout", UNAUTH)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/api/patients", UNAUTH)).toMatchObject({
      action: "json_error",
      status: 401,
    });
    expect(resolveRouteDecision("/api/admin/users", UNAUTH)).toMatchObject({
      action: "json_error",
      status: 401,
    });
  });

  it("returns 403 when sysadmin calls clinical APIs or doctor calls admin APIs", () => {
    expect(resolveRouteDecision("/api/patients", SYSADMIN)).toMatchObject({
      action: "json_error",
      status: 403,
      code: "FORBIDDEN_CLINICAL_DATA",
    });
    expect(resolveRouteDecision("/api/dashboard", SYSADMIN)).toMatchObject({
      action: "json_error",
      status: 403,
    });
    expect(resolveRouteDecision("/api/admin/users", SYSADMIN)).toEqual({
      action: "allow",
    });

    expect(resolveRouteDecision("/api/patients", DOCTOR)).toEqual({
      action: "allow",
    });
    expect(resolveRouteDecision("/api/admin/users", DOCTOR)).toMatchObject({
      action: "json_error",
      status: 403,
      code: "FORBIDDEN",
    });

    expect(resolveRouteDecision("/api/patients", PENDING)).toMatchObject({
      action: "json_error",
      status: 403,
    });
    expect(resolveRouteDecision("/api/admin/users", DEACTIVATED)).toMatchObject(
      {
        action: "json_error",
        status: 403,
      }
    );
  });
});
