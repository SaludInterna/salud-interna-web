"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

export function SignOutButton() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  async function handleClick() {
    setIsLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isLoading}
      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-60"
    >
      <LogOut className="h-4 w-4 text-ink-muted" aria-hidden="true" />
      <span>{isLoading ? "Cerrando sesión..." : "Cerrar sesión"}</span>
    </button>
  );
}
