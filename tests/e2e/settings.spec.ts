import { expect, test } from "@playwright/test";
import { createSeededStaffAccount } from "../helpers/db";

test.describe("Phase 3: Clinic & Doctor Profile Settings (Configuración)", () => {
  test("updates live preview, validates inputs, and persists shared clinic & personal doctor settings", async ({
    page,
    viewport,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const doctor = await createSeededStaffAccount({
      email: `e2e-settings-doc+${tag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Inicial",
      specialty: "Medicina General",
      colegiadoNumber: "10000",
    });

    // Sign in as Doctor
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill(doctor.email);
    await page.getByLabel("Contraseña").fill(doctor.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Navigate to Configuración via sidebar (desktop) or drawer (mobile)
    const isMobile = (viewport?.width ?? 1280) < 1024;
    if (isMobile) {
      await page.getByRole("button", { name: "Abrir menú" }).click();
      await page
        .getByRole("dialog", { name: "Menú de navegación" })
        .getByRole("link", { name: "Configuración" })
        .click();
    } else {
      await page
        .getByRole("complementary", { name: "Barra lateral" })
        .getByRole("link", { name: "Configuración" })
        .click();
    }

    await expect(page).toHaveURL(/\/configuracion$/);
    await expect(
      page.getByRole("heading", { name: "Configuración" })
    ).toBeVisible();

    const preview = page.getByTestId("prescription-header-preview");

    // Inline validation rejects blank clinic_name
    await page.getByLabel(/Nombre de la clínica/i).fill("   ");
    await page
      .getByRole("button", { name: "Guardar datos de la clínica" })
      .click();
    await expect(
      page.getByText("El nombre de la clínica es obligatorio.")
    ).toBeVisible();

    // Update clinic settings & verify live preview updates immediately
    const clinicAddress = `6a Avenida Zona 10, Of. ${tag.slice(-4)}`;
    await page.getByLabel(/Nombre de la clínica/i).fill("Salud Interna");
    await page.getByLabel(/Dirección/i).fill(clinicAddress);
    await page.getByLabel(/^Teléfono/i).fill("2334-5678");

    await expect(preview).toContainText("Salud Interna");
    await expect(preview).toContainText(clinicAddress);
    await expect(preview).toContainText("Tel. 2334-5678");

    await page
      .getByRole("button", { name: "Guardar datos de la clínica" })
      .click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Datos de la clínica guardados correctamente." })
    ).toBeVisible();

    // Update doctor profile & verify live preview updates immediately
    await page.getByLabel(/Nombre completo/i).fill("Dr. Adolfo Acevedo");
    await page.getByLabel(/Especialidad/i).fill("Medicina Interna");
    await page.getByLabel(/Número de colegiado/i).fill("54321");

    await expect(preview).toContainText("Dr. Adolfo Acevedo");
    await expect(preview).toContainText("Medicina Interna");
    await expect(preview).toContainText("Colegiado No. 54321");

    await page
      .getByRole("button", { name: "Guardar perfil médico" })
      .click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Perfil médico guardado correctamente." })
    ).toBeVisible();

    // Reload and verify values persisted in PostgreSQL
    await page.reload();
    await expect(page.getByLabel(/Dirección/i)).toHaveValue(clinicAddress);
    await expect(page.getByLabel(/Nombre completo/i)).toHaveValue(
      "Dr. Adolfo Acevedo"
    );
    await expect(page.getByLabel(/Especialidad/i)).toHaveValue(
      "Medicina Interna"
    );
    await expect(page.getByLabel(/Número de colegiado/i)).toHaveValue("54321");
    await expect(preview).toContainText("Colegiado No. 54321");

    // Ensure zero horizontal overflow and zero console/page errors
    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("blocks sysadmin from /configuracion and /api/settings*", async ({
    page,
  }) => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const sysadmin = await createSeededStaffAccount({
      email: `e2e-settings-admin+${tag}@saludinterna.test`,
      role: "sysadmin",
      status: "active",
      fullName: "Admin Restringido",
    });

    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill(sysadmin.email);
    await page.getByLabel("Contraseña").fill(sysadmin.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page).toHaveURL(/\/admin\/usuarios$/);

    await page.goto("/configuracion");
    await expect(page).toHaveURL(/\/admin\/usuarios$/);

    const statuses = await page.evaluate(async () => {
      const getRes = await fetch("/api/settings");
      const patchRes = await fetch("/api/settings/clinic", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinic_name: "Blocked" }),
      });
      return { get: getRes.status, patch: patchRes.status };
    });

    expect(statuses.get).toBe(403);
    expect(statuses.patch).toBe(403);
  });
});
