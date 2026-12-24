import { expect, test } from "@playwright/test";
import { createSeededStaffAccount } from "../helpers/db";

function uniqueDpi(seed: number): string {
  const randomDigits = String(Math.floor(Math.random() * 1_000_000_000)).padStart(
    9,
    "0"
  );
  return `${String(seed).padStart(4, "0")}${randomDigits}`;
}

test.describe("Phase 4: Patient Management (Paciente & Antecedentes)", () => {
  test("creates patient with Sin DPI & soft-required modal, replaces DPI, edits history, searches, archives & reactivates", async ({
    page,
    viewport,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        !msg.text().includes("409 (Conflict)")
      ) {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const suffix = tag.slice(-5);
    const doctor = await createSeededStaffAccount({
      email: `e2e-p4-doc+${tag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Adolfo Acevedo",
      specialty: "Medicina Interna",
    });

    // Sign in as Doctor
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill(doctor.email);
    await page.getByLabel("Contraseña").fill(doctor.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Navigate to Pacientes
    const isMobile = (viewport?.width ?? 1280) < 1024;
    if (isMobile) {
      await page.getByRole("button", { name: "Abrir menú" }).click();
      await page
        .getByRole("dialog", { name: "Menú de navegación" })
        .getByRole("link", { name: "Pacientes" })
        .click();
    } else {
      await page
        .getByRole("complementary", { name: "Barra lateral" })
        .getByRole("link", { name: "Pacientes" })
        .click();
    }

    await expect(page).toHaveURL(/\/pacientes$/);
    await expect(
      page.getByRole("heading", { name: "Pacientes" })
    ).toBeVisible();

    // Go to Nuevo paciente
    await page.getByRole("link", { name: "Nuevo paciente" }).first().click();
    await expect(page).toHaveURL(/\/pacientes\/nuevo$/);

    // 1. Test hard-required validation error
    await page.getByRole("button", { name: "Guardar paciente" }).click();
    await expect(
      page.getByText("Los nombres son obligatorios.")
    ).toBeVisible();

    // 2. Fill patient with Sin DPI + Female gynecological history, leaving some soft fields blank
    const lastName = `Castillo${suffix}`;
    await page.locator("#patient-given_name").fill("María Fernanda");
    await page.locator("#patient-last_name").fill(lastName);
    await page.locator("#patient-birth_date").fill("1988-03-15");
    await page.locator("#patient-gender").selectOption("Femenino");
    await page.locator("#patient-skip-dpi").check();
    await expect(page.locator("#patient-dpi")).toBeDisabled();
    await page.locator("#history-gynecological_history").fill("G2 P2 A0");
    await page.locator("#history-allergies").fill("Penicilina");

    await page.getByRole("button", { name: "Guardar paciente" }).click();

    // Soft-required warning modal appears without blocking
    const incompleteDialog = page.getByRole("dialog", {
      name: "Campos sin completar",
    });
    await expect(incompleteDialog).toBeVisible();
    await incompleteDialog
      .getByRole("button", { name: "Guardar de todos modos" })
      .click();

    // Redirected to Patient Profile with auto-generated Expediente & Sin DPI
    await expect(page).toHaveURL(/\/pacientes\/[0-9a-f-]+$/);
    await expect(
      page.getByRole("heading", { name: `María Fernanda ${lastName}` })
    ).toBeVisible();
    await expect(page.getByText(/Sin DPI · Expediente: SI-\d{6}/)).toBeVisible();
    await expect(page.getByText("G2 P2 A0")).toBeVisible();
    await expect(page.getByText("Penicilina")).toBeVisible();

    // 3. Edit patient: replace Sin DPI with a real 13-digit DPI & switch gender -> Masculino (clears gynecological_history)
    const realDpi = uniqueDpi(4201);
    await page.getByRole("button", { name: "Editar datos" }).click();
    const editPatientDialog = page.getByRole("dialog", {
      name: "Editar datos del paciente",
    });
    await expect(editPatientDialog).toBeVisible();
    await editPatientDialog.locator("#edit-skip-dpi").uncheck();
    await editPatientDialog.locator("#edit-dpi").fill(realDpi);
    await editPatientDialog.locator("#edit-gender").selectOption("Masculino");
    await expect(
      editPatientDialog.getByText(/antecedentes ginecológicos guardados se eliminarán/i)
    ).toBeVisible();

    await editPatientDialog
      .getByRole("button", { name: "Guardar cambios" })
      .click();

    // Confirm soft-required modal for blank contact fields
    await page
      .getByRole("dialog", { name: "Campos sin completar" })
      .getByRole("button", { name: "Guardar de todos modos" })
      .click();

    await expect(editPatientDialog).toBeHidden();
    await expect(page.getByText(`DPI: ${realDpi}`)).toBeVisible();
    await expect(page.getByText("Antecedentes ginecológicos")).toHaveCount(0);
    await expect(page.getByText("G2 P2 A0")).toHaveCount(0);

    // 4. Edit Antecedentes
    const antecedentesSection = page.locator("section", {
      has: page.getByRole("heading", { name: "Antecedentes" }),
    });
    await antecedentesSection.getByRole("button", { name: "Editar" }).click();
    const editHistoryDialog = page.getByRole("dialog", {
      name: "Editar antecedentes",
    });
    await expect(editHistoryDialog).toBeVisible();
    await editHistoryDialog
      .locator("#edit-history-allergies")
      .fill("Penicilina y sulfas");
    await editHistoryDialog
      .getByRole("button", { name: "Guardar antecedentes" })
      .click();
    await page
      .getByRole("dialog", { name: "Campos sin completar" })
      .getByRole("button", { name: "Guardar de todos modos" })
      .click();
    await expect(editHistoryDialog).toBeHidden();
    await expect(page.getByText("Penicilina y sulfas")).toBeVisible();

    // 5. Verify duplicate DPI rejection focuses #patient-dpi and displays error clearly
    await page.goto("/pacientes/nuevo");
    await page.locator("#patient-given_name").fill("Duplicado");
    await page.locator("#patient-last_name").fill("Prueba");
    await page.locator("#patient-birth_date").fill("1991-01-01");
    await page.locator("#patient-dpi").fill(realDpi);
    await page.getByRole("button", { name: "Guardar paciente" }).click();
    await page
      .getByRole("dialog", { name: "Campos sin completar" })
      .getByRole("button", { name: "Guardar de todos modos" })
      .click();
    await expect(
      page.getByText("Ya existe un paciente registrado con este DPI.").first()
    ).toBeVisible();
    await expect(page.locator("#patient-dpi")).toBeFocused();

    // 6. Verify global top-bar search finds the active patient and navigates to their profile
    const globalSearch = page.getByPlaceholder(
      "Buscar paciente por nombre, DPI, expediente o teléfono"
    );
    await globalSearch.fill(lastName);
    const searchOption = page.getByRole("option").filter({ hasText: lastName });
    await expect(searchOption).toBeVisible();
    await searchOption.click();
    await expect(page).toHaveURL(/\/pacientes\/[0-9a-f-]+$/);

    // 7. Archive patient -> moves from Activos tab to Archivados tab, then Reactivate
    await page.getByRole("button", { name: "Archivar paciente" }).click();
    const archiveDialog = page.getByRole("dialog", {
      name: "Archivar paciente",
    });
    await expect(archiveDialog).toBeVisible();
    await archiveDialog
      .getByRole("button", { name: "Archivar paciente" })
      .click();
    await expect(archiveDialog).toBeHidden();
    await expect(page.getByText("Archivado", { exact: true })).toBeVisible();

    // Directory Activos should not list the archived patient; Archivados should list it
    await page.goto("/pacientes");
    if (!isMobile) {
      // Clicking table column headers toggles ascending / descending sort
      const nameHeader = page.locator("th", { hasText: "Paciente" });
      await nameHeader.getByRole("button", { name: "Paciente" }).click();
      await expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
      await nameHeader.getByRole("button", { name: "Paciente" }).click();
      await expect(nameHeader).toHaveAttribute("aria-sort", "descending");
    }
    await page.getByLabel("Filtrar pacientes").fill(lastName);
    await expect(
      page.getByText("Sin resultados para tu búsqueda")
    ).toBeVisible();

    await page.getByRole("tab", { name: "Archivados" }).click();
    const visibleArchivedLink = page
      .locator("a:visible")
      .filter({ hasText: lastName })
      .first();
    await expect(visibleArchivedLink).toBeVisible();

    // Open from Archivados and Reactivate
    await visibleArchivedLink.click();
    await expect(page).toHaveURL(/\/pacientes\/[0-9a-f-]+$/);
    await page.getByRole("button", { name: "Reactivar paciente" }).click();
    const reactivateDialog = page.getByRole("dialog", {
      name: "Reactivar paciente",
    });
    await expect(reactivateDialog).toBeVisible();
    await reactivateDialog
      .getByRole("button", { name: "Reactivar paciente" })
      .click();
    await expect(reactivateDialog).toBeHidden();
    await expect(page.getByText("Archivado", { exact: true })).toHaveCount(0);

    // Verify no horizontal overflow and no console/page errors
    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
