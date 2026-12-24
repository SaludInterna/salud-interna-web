import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrescriptionHeader } from "@/components/clinical/PrescriptionHeader";
import { SettingsClient } from "@/components/settings/SettingsClient";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock, push: vi.fn() }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  refreshMock.mockReset();
});

describe("PrescriptionHeader", () => {
  it("renders clinic and doctor details cleanly", () => {
    render(
      <PrescriptionHeader
        clinicName="Salud Interna"
        clinicAddress="6a Avenida 10-20 Zona 10"
        clinicPhone="2334-5678"
        doctorName="Dr. Adolfo Acevedo"
        doctorSpecialty="Medicina Interna"
        doctorColegiado="12345"
      />
    );

    expect(screen.getByText("Salud Interna")).toBeInTheDocument();
    expect(screen.getByText("6a Avenida 10-20 Zona 10")).toBeInTheDocument();
    expect(screen.getByText("Tel. 2334-5678")).toBeInTheDocument();
    expect(screen.getByText("Dr. Adolfo Acevedo")).toBeInTheDocument();
    expect(screen.getByText("Medicina Interna")).toBeInTheDocument();
    expect(screen.getByText("Colegiado No. 12345")).toBeInTheDocument();
  });

  it("falls back cleanly when optional fields are null or blank", () => {
    render(
      <PrescriptionHeader
        clinicName=""
        clinicAddress={null}
        clinicPhone="   "
        doctorName={null}
        doctorSpecialty={null}
        doctorColegiado={null}
      />
    );

    expect(screen.getByText("Salud Interna")).toBeInTheDocument();
    expect(screen.getByText("Nombre del médico")).toBeInTheDocument();
    expect(screen.queryByText(/Tel\./)).not.toBeInTheDocument();
    expect(screen.queryByText(/Colegiado No\./)).not.toBeInTheDocument();
  });
});

describe("SettingsClient", () => {
  const baseClinic = {
    id: 1,
    clinic_name: "Salud Interna",
    address: "Zona 10",
    phone_number: "2334-5678",
    updated_at: "2026-12-24T00:00:00Z",
  };

  const baseProfile = {
    id: "00000000-0000-0000-0000-000000000001",
    email: "doctor@saludinterna.test",
    full_name: "Dr. Adolfo Acevedo",
    specialty: "Medicina Interna",
    colegiado_number: "12345",
    updated_at: "2026-12-24T00:00:00Z",
  };

  it("updates the live prescription header preview as the user edits fields", () => {
    render(
      <SettingsClient initialClinic={baseClinic} initialProfile={baseProfile} />
    );

    fireEvent.change(screen.getByLabelText(/Nombre de la clínica/i), {
      target: { value: "Clínica Salud Interna Central" },
    });
    fireEvent.change(screen.getByLabelText(/Número de colegiado/i), {
      target: { value: "99887" },
    });

    const preview = screen.getByTestId("prescription-header-preview");
    expect(preview).toHaveTextContent("Clínica Salud Interna Central");
    expect(preview).toHaveTextContent("Colegiado No. 99887");
  });

  it("blocks empty clinic name locally and persists valid clinic & profile updates", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              clinic: {
                ...baseClinic,
                clinic_name: "Salud Interna Zona 14",
                address: "5a Avenida",
                phone_number: "2222-3333",
              },
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              profile: {
                ...baseProfile,
                full_name: "Dr. Adolfo Acevedo M.",
                specialty: "Medicina Interna y Geriatría",
                colegiado_number: "54321",
              },
            },
          }),
          { status: 200 }
        )
      );

    render(
      <SettingsClient initialClinic={baseClinic} initialProfile={baseProfile} />
    );

    // Clear required clinic_name -> inline Spanish validation error, no network request
    fireEvent.change(screen.getByLabelText(/Nombre de la clínica/i), {
      target: { value: "   " },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar datos de la clínica" })
    );
    expect(
      screen.getByText("El nombre de la clínica es obligatorio.")
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Valid clinic update
    fireEvent.change(screen.getByLabelText(/Nombre de la clínica/i), {
      target: { value: "Salud Interna Zona 14" },
    });
    fireEvent.change(screen.getByLabelText(/Dirección/i), {
      target: { value: "5a Avenida" },
    });
    fireEvent.change(screen.getByLabelText(/Teléfono/i), {
      target: { value: "2222-3333" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar datos de la clínica" })
    );

    await waitFor(() => {
      expect(
        screen.getByText("Datos de la clínica guardados correctamente.")
      ).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/settings/clinic",
      expect.objectContaining({ method: "PATCH" })
    );

    // Valid profile update
    fireEvent.change(screen.getByLabelText(/Nombre completo/i), {
      target: { value: "Dr. Adolfo Acevedo M." },
    });
    fireEvent.change(screen.getByLabelText(/Especialidad/i), {
      target: { value: "Medicina Interna y Geriatría" },
    });
    fireEvent.change(screen.getByLabelText(/Número de colegiado/i), {
      target: { value: "54321" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar perfil médico" })
    );

    await waitFor(() => {
      expect(
        screen.getByText("Perfil médico guardado correctamente.")
      ).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/settings/profile",
      expect.objectContaining({ method: "PATCH" })
    );
    expect(refreshMock).toHaveBeenCalledTimes(2);
  });
});
