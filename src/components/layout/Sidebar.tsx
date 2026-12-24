"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Home, Settings, ShieldCheck, Users, X } from "lucide-react";
import { BrandMark } from "./BrandMark";

export type AppRole = "doctor" | "sysadmin";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
}

const DOCTOR_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/pacientes", label: "Pacientes", icon: Users },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];

const SYSADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/admin/usuarios", label: "Usuarios", icon: ShieldCheck },
];

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface SidebarProps {
  role: AppRole;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ role, mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname() ?? "/";
  const navItems = role === "sysadmin" ? SYSADMIN_NAV_ITEMS : DOCTOR_NAV_ITEMS;

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCloseMobile();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  function renderNavLinks(onNavigate?: () => void) {
    return (
      <nav aria-label="Navegación principal" className="mt-6 flex-1 space-y-1">
        {navItems.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                active
                  ? "bg-brand-primary text-white"
                  : "text-blue-100 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon
                className={`h-5 w-5 shrink-0 ${
                  active ? "text-white" : "text-brand-secondary"
                }`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <>
      {/* Fixed desktop sidebar (>= 1024px) */}
      <aside
        aria-label="Barra lateral"
        className="no-print hidden w-60 shrink-0 flex-col bg-brand-indigo px-4 py-5 text-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex"
      >
        <div className="px-2">
          <BrandMark variant="dark" />
        </div>
        {renderNavLinks()}
      </aside>

      {/* Mobile & tablet slide-over drawer (< 1024px) */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            className="relative z-50 flex w-64 max-w-[80vw] flex-col bg-brand-indigo px-4 py-5 text-white shadow-xl"
          >
            <div className="flex items-center justify-between px-2">
              <BrandMark variant="dark" />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Cerrar menú"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-blue-100 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNavLinks(onCloseMobile)}
          </aside>
        </div>
      )}
    </>
  );
}
