import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IncompleteFieldsModal } from "@/components/ui/IncompleteFieldsModal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { SoftRequiredLabel } from "@/components/ui/SoftRequiredLabel";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/ui/FeedbackStates";
import { AppShell } from "@/components/layout/AppShell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));

describe("shared UI components", () => {
  it("renders IncompleteFieldsModal and invokes review/confirm callbacks", () => {
    const onReview = vi.fn();
    const onConfirmSave = vi.fn();

    render(
      <IncompleteFieldsModal
        open={true}
        missingFields={["Teléfono", "Alergias"]}
        onReview={onReview}
        onConfirmSave={onConfirmSave}
      />
    );

    expect(screen.getByText("Campos sin completar")).toBeInTheDocument();
    expect(
      screen.getByText(/Hay 2 campos recomendados sin completar/)
    ).toBeInTheDocument();
    expect(screen.getByText("Teléfono")).toBeInTheDocument();
    expect(screen.getByText("Alergias")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Revisar campos" }));
    expect(onReview).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Guardar de todos modos" })
    );
    expect(onConfirmSave).toHaveBeenCalledTimes(1);
  });

  it("renders ConfirmModal, SoftRequiredLabel, and feedback states in Spanish", () => {
    const onConfirm = vi.fn();
    const onRetry = vi.fn();

    render(
      <div>
        <SoftRequiredLabel htmlFor="dpi" requirement="hard">
          DPI
        </SoftRequiredLabel>
        <SoftRequiredLabel htmlFor="diag" requirement="optional">
          Diagnóstico
        </SoftRequiredLabel>
        <LoadingState message="Cargando expediente..." />
        <EmptyState title="Sin registros" description="Agregue una consulta." />
        <ErrorState message="Error de conexión" onRetry={onRetry} />
        <ConfirmModal
          open={true}
          title="Archivar paciente"
          description="El paciente pasará a la pestaña Archivados."
          confirmLabel="Archivar"
          tone="danger"
          onCancel={vi.fn()}
          onConfirm={onConfirm}
        />
      </div>
    );

    expect(screen.getByText("(opcional)")).toBeInTheDocument();
    expect(screen.getByText("Cargando expediente...")).toBeInTheDocument();
    expect(screen.getByText("Sin registros")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Archivar" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("AppShell role navigation & branding", () => {
  it("shows clinical navigation and global patient search for doctor role without SALI OS", () => {
    render(
      <AppShell
        role="doctor"
        userName="Dr. Adolfo Acevedo"
        userSubtitle="Medicina Interna"
      >
        <div>Contenido</div>
      </AppShell>
    );

    expect(screen.getByText("Salud Interna")).toBeInTheDocument();
    expect(screen.queryByText(/SALI OS/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Inicio" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pacientes" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Configuración" })
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(
        "Buscar paciente por nombre, DPI, expediente o teléfono"
      )
    ).toBeInTheDocument();
  });

  it("shows only Usuarios navigation and hides clinical search for sysadmin role", () => {
    render(
      <AppShell role="sysadmin" userName="Admin Sistemas">
        <div>Gestión de usuarios</div>
      </AppShell>
    );

    expect(screen.getByRole("link", { name: "Usuarios" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Pacientes" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Configuración" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText(/Buscar paciente/i)
    ).not.toBeInTheDocument();
  });
});
