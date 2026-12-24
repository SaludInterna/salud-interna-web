import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ui/FeedbackStates";
import { Stethoscope } from "lucide-react";

/**
 * Temporary Phase 1 home route demonstrating the responsive Salud Interna layout shell.
 * Phase 2 wires authentication guards; Phase 8 implements the full Inicio dashboard.
 */
export default function HomePage() {
  return (
    <AppShell
      role="doctor"
      userName="Salud Interna"
      userSubtitle="Medicina Interna"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Inicio
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Resumen general de la clínica.
          </p>
        </div>

        <EmptyState
          icon={<Stethoscope className="h-5 w-5" aria-hidden="true" />}
          title="Sistema base listo"
          description="El diseño y la navegación responsiva de Salud Interna están configurados. Los módulos de autenticación, pacientes y consultas se habilitarán en las siguientes fases."
        />
      </div>
    </AppShell>
  );
}
