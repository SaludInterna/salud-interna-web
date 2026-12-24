import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatIsoDateSpanish,
  tokenizePatientSearchQuery,
} from "@/lib/domain/patients";
import { NewPatientFormClient } from "@/components/patients/NewPatientFormClient";

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  pushMock.mockReset();
  refreshMock.mockReset();
});

describe("patient domain helpers", () => {
  it("tokenizes multi-word search queries and strips PostgREST filter delimiters", () => {
    expect(tokenizePatientSearchQuery("  María, (López)*  SI-000012 ")).toEqual(
      ["María", "López", "SI-000012"]
    );
    expect(tokenizePatientSearchQuery("   ")).toEqual([]);
    expect(tokenizePatientSearchQuery("a b c d e f")).toHaveLength(4);
  });

  it("formats ISO dates to DD/MM/YYYY", () => {
    expect(formatIsoDateSpanish("1988-03-15")).toBe("15/03/1988");
  });
});

describe("NewPatientFormClient", () => {
  it("blocks submit on missing hard-required fields, toggles Sin DPI, hides gynecological history for Masculino, and opens Campos sin completar modal", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: { patient: { id: "00000000-0000-0000-0000-000000000099" } },
        }),
        { status: 201 }
      )
    );

    render(<NewPatientFormClient />);

    // Female by default -> Antecedentes ginecológicos is visible
    expect(
      screen.getByLabelText(/Antecedentes ginecológicos/i)
    ).toBeInTheDocument();

    // Submit empty form -> hard validation blocks submission
    fireEvent.click(screen.getByRole("button", { name: "Guardar paciente" }));
    expect(
      screen.getByText("Los nombres son obligatorios.")
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Switch to Masculino -> Antecedentes ginecológicos disappears completely
    fireEvent.change(screen.getByLabelText(/Género/i), {
      target: { value: "Masculino" },
    });
    expect(
      screen.queryByLabelText(/Antecedentes ginecológicos/i)
    ).not.toBeInTheDocument();

    // Check Sin DPI -> disables DPI input and shows automatic Expediente note
    fireEvent.click(screen.getByLabelText("Sin DPI"));
    expect(screen.getByLabelText(/^DPI/i)).toBeDisabled();
    expect(
      screen.getByText(/número de expediente único/i)
    ).toBeInTheDocument();

    // Fill only hard-required fields and submit -> opens soft-required warning modal
    fireEvent.change(screen.getByLabelText(/Nombres/i), {
      target: { value: "Carlos" },
    });
    fireEvent.change(screen.getByLabelText(/Apellidos/i), {
      target: { value: "Méndez" },
    });
    fireEvent.change(screen.getByLabelText(/Fecha de nacimiento/i), {
      target: { value: "1990-05-10" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Guardar paciente" }));

    expect(screen.getByText("Campos sin completar")).toBeInTheDocument();
    expect(
      screen.queryByText("Antecedentes ginecológicos")
    ).not.toBeInTheDocument();

    // Confirm save with blanks -> posts to /api/patients and navigates to profile
    fireEvent.click(
      screen.getByRole("button", { name: "Guardar de todos modos" })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/patients",
        expect.objectContaining({ method: "POST" })
      );
      expect(pushMock).toHaveBeenCalledWith(
        "/pacientes/00000000-0000-0000-0000-000000000099"
      );
    });
  });
});
