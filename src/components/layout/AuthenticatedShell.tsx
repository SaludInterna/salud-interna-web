"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "./AppShell";
import type { AppRole } from "./Sidebar";

interface AuthenticatedShellProps {
  role: AppRole;
  userName: string;
  userSubtitle?: string | null;
  children: ReactNode;
}

/**
 * Client wrapper around AppShell that wires logout cleanly through `/api/auth/logout`.
 */
export function AuthenticatedShell({
  role,
  userName,
  userSubtitle,
  children,
}: AuthenticatedShellProps) {
  const router = useRouter();

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <AppShell
      role={role}
      userName={userName}
      userSubtitle={userSubtitle}
      onSignOut={handleSignOut}
    >
      {children}
    </AppShell>
  );
}
