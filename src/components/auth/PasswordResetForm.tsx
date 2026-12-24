"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  getHomeRouteForStaff,
  type StaffRole,
  type StaffStatus,
} from "@/lib/auth/routing";
import { BrandMark } from "@/components/layout/BrandMark";
import { Toast } from "@/components/ui/Toast";

type ResetMode = "request" | "update" | "invite";

interface PasswordResetFormProps {
  initialMode: ResetMode;
}

export function PasswordResetForm({ initialMode }: PasswordResetFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<ResetMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingLink, setIsProcessingLink] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();

    async function hydrateAuthLink() {
      const hash = window.location.hash;
      const searchParams = new URLSearchParams(window.location.search);
      const code = searchParams.get("code");

      // Handle server-initiated invite or recovery links that arrive with hash tokens
      if (hash && hash.includes("access_token=")) {
        setIsProcessingLink(true);
        const hashParams = new URLSearchParams(hash.slice(1));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        const linkType = hashParams.get("type");

        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          // Remove sensitive tokens from browser address bar
          window.history.replaceState(null, "", window.location.pathname);

          if (sessionError) {
            setError(
              "El enlace ha expirado o ya fue utilizado. Solicite un nuevo enlace de recuperación."
            );
          } else {
            setMode(linkType === "invite" ? "invite" : "update");
          }
        }
        setIsProcessingLink(false);
        return;
      }

      // Handle PKCE code recovery links landing directly on /auth/recuperar
      if (code) {
        setIsProcessingLink(true);
        const { error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(code);
        window.history.replaceState(null, "", window.location.pathname);

        if (exchangeError) {
          setError(
            "El enlace ha expirado o ya fue utilizado. Solicite un nuevo enlace de recuperación."
          );
        } else {
          setMode("update");
        }
        setIsProcessingLink(false);
      }
    }

    void hydrateAuthLink();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("update");
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleRequestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) {
      setError("Ingrese un correo electrónico válido.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/recuperar`;
      await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo,
      });

      // Always show neutral confirmation to avoid account enumeration
      setSuccessMessage(
        "Si existe una cuenta registrada con este correo, recibirá un enlace para restablecer su contraseña."
      );
      setEmail("");
    } catch {
      setError(
        "No se pudo procesar la solicitud en este momento. Intente nuevamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(
          "No se pudo actualizar la contraseña. Solicite un nuevo enlace de recuperación."
        );
        return;
      }

      let destination = "/";
      if (data.user) {
        const { data: profile } = await supabase
          .from("staff_profiles")
          .select("role, status")
          .eq("id", data.user.id)
          .maybeSingle();

        destination = getHomeRouteForStaff(
          (profile?.role as StaffRole) ?? null,
          (profile?.status as StaffStatus) ?? "pending"
        );
      }

      router.replace(destination);
      router.refresh();
    } catch {
      setError("Ocurrió un error inesperado al actualizar la contraseña.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const isPasswordSetFlow = mode === "update" || mode === "invite";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 shadow-xs sm:p-8">
        <div className="flex justify-center">
          <BrandMark variant="light" />
        </div>

        <h1 className="mt-6 text-center text-xl font-semibold text-ink">
          {mode === "invite"
            ? "Configura tu contraseña"
            : isPasswordSetFlow
              ? "Nueva contraseña"
              : "Recuperar contraseña"}
        </h1>
        <p className="mt-1 text-center text-sm text-ink-muted">
          {isPasswordSetFlow
            ? "Ingresa una contraseña segura de al menos 8 caracteres para acceder a tu cuenta."
            : "Te enviaremos un enlace a tu correo para establecer o restablecer tu contraseña."}
        </p>

        {error && (
          <div className="mt-5">
            <Toast message={error} tone="error" />
          </div>
        )}

        {successMessage && (
          <div className="mt-5">
            <Toast message={successMessage} tone="success" />
          </div>
        )}

        {isProcessingLink ? (
          <p className="mt-6 text-center text-sm text-ink-muted">
            Validando enlace de acceso...
          </p>
        ) : isPasswordSetFlow ? (
          <form
            onSubmit={handleUpdatePassword}
            className="mt-6 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-ink"
              >
                Nueva contraseña
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-sm font-medium text-ink"
              >
                Confirmar contraseña
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={isSubmitting}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] w-full rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isSubmitting ? "Guardando..." : "Guardar contraseña"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleRequestReset}
            className="mt-6 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="reset-email"
                className="block text-sm font-medium text-ink"
              >
                Correo electrónico
              </label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isSubmitting}
                placeholder="nombre@clinica.com"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] w-full rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isSubmitting
                ? "Enviando enlace..."
                : "Enviar enlace de recuperación"}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="text-sm font-medium text-brand-primary hover:underline"
          >
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    </main>
  );
}
