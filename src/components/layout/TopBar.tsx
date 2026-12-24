"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, Settings, User } from "lucide-react";
import {
  GlobalPatientSearch,
  type GlobalSearchPatientItem,
} from "./GlobalPatientSearch";
import type { AppRole } from "./Sidebar";

interface TopBarProps {
  role: AppRole;
  userName: string;
  userSubtitle?: string | null;
  onOpenMobileMenu: () => void;
  onSignOut?: () => void | Promise<void>;
  onPatientSearch?: (query: string) => Promise<GlobalSearchPatientItem[]>;
}

export function TopBar({
  role,
  userName,
  userSubtitle,
  onOpenMobileMenu,
  onSignOut,
  onPatientSearch,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-surface px-4 lg:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink hover:bg-canvas lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        {role === "doctor" ? (
          <GlobalPatientSearch onSearch={onPatientSearch} />
        ) : (
          <span className="truncate text-sm font-medium text-ink-muted">
            Administración del sistema
          </span>
        )}
      </div>

      <div ref={menuRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Menú de usuario"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-canvas"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-indigo text-white">
            <User className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="hidden min-w-0 sm:block">
            <span className="block max-w-[180px] truncate text-sm font-medium text-ink">
              {userName}
            </span>
            {userSubtitle && (
              <span className="block max-w-[180px] truncate text-xs text-ink-muted">
                {userSubtitle}
              </span>
            )}
          </span>
          <ChevronDown
            className="h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 z-30 mt-1.5 w-56 rounded-xl border border-border-subtle bg-surface py-1.5 shadow-lg"
          >
            <div className="border-b border-border-subtle px-4 py-2 sm:hidden">
              <p className="truncate text-sm font-medium text-ink">
                {userName}
              </p>
              {userSubtitle && (
                <p className="truncate text-xs text-ink-muted">
                  {userSubtitle}
                </p>
              )}
            </div>

            {role === "doctor" && (
              <Link
                href="/configuracion"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center gap-2.5 px-4 py-2 text-sm text-ink hover:bg-canvas"
              >
                <Settings
                  className="h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <span>Configuración</span>
              </Link>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                void onSignOut?.();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-ink hover:bg-canvas"
            >
              <LogOut className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
