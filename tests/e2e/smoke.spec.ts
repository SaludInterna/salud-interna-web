import { expect, test } from "@playwright/test";
import { createSeededStaffAccount } from "../helpers/db";

test.describe("Salud Interna responsive layout shell smoke tests", () => {
  test("redirects unauthenticated visitors to /login and renders responsive doctor shell once signed in", async ({
    page,
    viewport,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const doctor = await createSeededStaffAccount({
      email: `smoke-doctor+${tag}@saludinterna.test`,
      role: "doctor",
      status: "active",
      fullName: "Dr. Adolfo Acevedo",
      specialty: "Medicina Interna",
    });

    // Unauthenticated access to / redirects cleanly to /login
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page).toHaveTitle("Salud Interna");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    // Sign in as Doctor
    await page.getByLabel("Correo electrónico").fill(doctor.email);
    await page.getByLabel("Contraseña").fill(doctor.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();
    await expect(page.getByText(/SALI OS/i)).toHaveCount(0);

    // Top bar global patient search must be visible on both desktop and mobile
    const searchInput = page.getByPlaceholder(
      "Buscar paciente por nombre, DPI, expediente o teléfono"
    );
    await expect(searchInput).toBeVisible();

    const isMobile = (viewport?.width ?? 1280) < 1024;
    if (isMobile) {
      const openMenuButton = page.getByRole("button", { name: "Abrir menú" });
      await expect(openMenuButton).toBeVisible();
      await openMenuButton.click();

      const drawer = page.getByRole("dialog", { name: "Menú de navegación" });
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole("link", { name: "Inicio" })).toBeVisible();
      await expect(
        drawer.getByRole("link", { name: "Pacientes" })
      ).toBeVisible();
      await expect(
        drawer.getByRole("link", { name: "Configuración" })
      ).toBeVisible();

      await drawer.getByRole("button", { name: "Cerrar menú" }).click();
      await expect(drawer).toBeHidden();
    } else {
      const sidebar = page.getByRole("complementary", {
        name: "Barra lateral",
      });
      await expect(sidebar).toBeVisible();
      await expect(sidebar.getByText("Salud Interna")).toBeVisible();
      await expect(sidebar.getByRole("link", { name: "Inicio" })).toBeVisible();
      await expect(
        sidebar.getByRole("link", { name: "Pacientes" })
      ).toBeVisible();
      await expect(
        sidebar.getByRole("link", { name: "Configuración" })
      ).toBeVisible();
    }

    // Open user menu and verify expected Spanish actions
    await page.getByRole("button", { name: "Menú de usuario" }).click();
    await expect(
      page.getByRole("menuitem", { name: "Configuración" })
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "Cerrar sesión" })
    ).toBeVisible();

    // Ensure no horizontal page overflow on either desktop or mobile
    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Sign out returns to /login
    await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
