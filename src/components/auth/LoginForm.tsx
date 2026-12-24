"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  getHomeRouteForStaff,
  type StaffRole,
  type StaffStatus,
} from "@/lib/auth/routing";
import { BrandMark } from "@/components/layout/BrandMark";
import { Toast } from "@/components/ui/Toast";

interface LoginFormProps {
  initialError?: string | null;
  initialNotice?: string | null;
}

export function LoginForm({ initialError, initialNotice }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Ingrese su correo electrónico y contraseña.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

      if (signInError || !data.user) {
        setError(
          "No se pudo iniciar sesión. Verifique su correo y contraseña o contacte al administrador."
        );
        return;
      }

      const { data: profile } = await supabase
        .from("staff_profiles")
        .select("role, status")
        .eq("id", data.user.id)
        .maybeSingle();

      const destination = getHomeRouteForStaff(
        (profile?.role as StaffRole) ?? null,
        (profile?.status as StaffStatus) ?? "pending"
      );

      router.replace(destination);
      router.refresh();
    } catch {
      setError("Ocurrió un error inesperado al iniciar sesión. Intente de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });

      if (oauthError) {
        setError("No se pudo iniciar sesión con Google. Intente nuevamente.");
        setIsGoogleLoading(false);
      }
    } catch {
      setError("No se pudo iniciar sesión con Google. Intente nuevamente.");
      setIsGoogleLoading(false);
    }
  }

  const busy = isSubmitting || isGoogleLoading;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 shadow-xs sm:p-8">
        <div className="flex justify-center">
          <BrandMark variant="light" subtitle="Sistema de gestión clínica" />
        </div>

        <h1 className="mt-6 text-center text-xl font-semibold text-ink">
          Iniciar sesión
        </h1>
        <p className="mt-1 text-center text-sm text-ink-muted">
          Acceso exclusivo para personal autorizado de la clínica.
        </p>

        {initialNotice && !error && (
          <div className="mt-5">
            <Toast message={initialNotice} tone="success" />
          </div>
        )}

        {error && (
          <div className="mt-5">
            <Toast message={error} tone="error" />
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-ink"
            >
              Correo electrónico
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              placeholder="nombre@clinica.com"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-ink"
              >
                Contraseña
              </label>
              <Link
                href="/auth/recuperar"
                className="text-xs font-medium text-brand-primary hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={busy}
              placeholder="••••••••"
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {isSubmitting ? "Iniciando sesión..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-border-subtle" />
          <span className="text-xs font-medium text-ink-muted">o</span>
          <div className="h-px flex-1 bg-border-subtle" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={busy}
          className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-border-subtle bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-60"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
            />
          </svg>
          <span>
            {isGoogleLoading ? "Redirigiendo..." : "Continuar con Google"}
          </span>
        </button>
      </div>
    </main>
  );
}
