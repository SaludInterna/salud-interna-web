import { Clock, ShieldAlert } from "lucide-react";
import { requirePendingOrDeactivatedPage } from "@/lib/auth/guards";
import { BrandMark } from "@/components/layout/BrandMark";
import { SignOutButton } from "@/components/auth/SignOutButton";

export default async function AccesoPendientePage() {
  const auth = await requirePendingOrDeactivatedPage();
  const isDeactivated = auth.status === "deactivated";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-border-subtle bg-surface p-6 text-center shadow-xs sm:p-8">
        <div className="flex justify-center">
          <BrandMark variant="light" />
        </div>

        <div className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-brand-primary">
          {isDeactivated ? (
            <ShieldAlert
              className="h-6 w-6 text-feedback-danger"
              aria-hidden="true"
            />
          ) : (
            <Clock className="h-6 w-6 text-brand-primary" aria-hidden="true" />
          )}
        </div>

        <h1 className="mt-4 text-xl font-semibold text-ink">
          {isDeactivated ? "Cuenta desactivada" : "Acceso pendiente"}
        </h1>

        <p className="mt-2 text-sm leading-6 text-ink-muted">
          {isDeactivated
            ? "Tu cuenta ha sido desactivada y no tiene acceso al sistema de la clínica. Si consideras que es un error, comunícate con el administrador."
            : "Tu cuenta fue registrada correctamente, pero aún está pendiente de aprobación y asignación de rol por parte del administrador de la clínica."}
        </p>

        {auth.email && (
          <p className="mt-4 rounded-lg border border-border-subtle bg-canvas px-3 py-2 text-xs text-ink-muted">
            Sesión actual: <span className="font-medium text-ink">{auth.email}</span>
          </p>
        )}

        <div className="mt-6">
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
