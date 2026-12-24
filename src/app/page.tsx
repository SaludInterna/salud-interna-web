import { Stethoscope } from "lucide-react";
import { requireActiveDoctorPage } from "@/lib/auth/guards";
import { AuthenticatedShell } from "@/components/layout/AuthenticatedShell";
import { EmptyState } from "@/components/ui/FeedbackStates";

/**
 * Doctor Home route (Inicio).
 * Protected by requireActiveDoctorPage; Phase 8 populates live clinic metrics and drafts.
 */
export default async function HomePage() {
  const auth = await requireActiveDoctorPage();
  const displayName = auth.profile?.full_name || auth.email;
  const specialty = auth.profile?.specialty || "Médico";

  return (
    <AuthenticatedShell
      role="doctor"
      userName={displayName}
      userSubtitle={specialty}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Inicio
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Hola, {displayName}.
          </p>
        </div>

        <EmptyState
          icon={<Stethoscope className="h-5 w-5" aria-hidden="true" />}
          title="Panel principal listo"
          description="El resumen de pacientes activos, borradores pendientes y consultas recientes se habilitará conforme se completen los módulos clínicos."
        />
      </div>
    </AuthenticatedShell>
  );
}
