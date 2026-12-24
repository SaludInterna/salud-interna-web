"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import type { GlobalSearchPatientItem } from "./GlobalPatientSearch";
import { Sidebar, type AppRole } from "./Sidebar";
import { TopBar } from "./TopBar";

interface AppShellProps {
  role: AppRole;
  userName: string;
  userSubtitle?: string | null;
  onSignOut?: () => void | Promise<void>;
  onPatientSearch?: (query: string) => Promise<GlobalSearchPatientItem[]>;
  children: ReactNode;
}

/**
 * Primary authenticated layout shell for Salud Interna:
 * fixed Indigo sidebar on desktop, slide-over drawer on tablet/mobile,
 * sticky top bar, and centered content canvas.
 */
export function AppShell({
  role,
  userName,
  userSubtitle,
  onSignOut,
  onPatientSearch,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        role={role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <TopBar
          role={role}
          userName={userName}
          userSubtitle={userSubtitle}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onSignOut={onSignOut}
          onPatientSearch={onPatientSearch}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
