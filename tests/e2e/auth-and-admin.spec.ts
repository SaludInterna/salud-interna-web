import { expect, test } from "@playwright/test";
import { createSeededStaffAccount } from "../helpers/db";

test.describe("Phase 2: Authentication, Pending Blocking, and Sysadmin Panel", () => {
  test("renders Spanish login & password reset flows without public signup", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(
      page.getByRole("heading", { name: "Iniciar sesión" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Continuar con Google" })
    ).toBeVisible();
    await expect(page.getByText(/Registrarse|Crear cuenta/i)).toHaveCount(0);

    // Invalid credentials show Spanish feedback
    await page.getByLabel("Correo electrónico").fill("noexiste@saludinterna.test");
    await page.getByLabel("Contraseña").fill("WrongPassword123!");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: /No se pudo iniciar sesión/i })
    ).toBeVisible();

    // Navigate to password recovery screen and request link
    await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
    await expect(page).toHaveURL(/\/auth\/recuperar$/);
    await expect(
      page.getByRole("heading", { name: "Recuperar contraseña" })
    ).toBeVisible();

    await page
      .getByLabel("Correo electrónico")
      .fill("doctor@saludinterna.test");
    await page
      .getByRole("button", { name: "Enviar enlace de recuperación" })
      .click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /Si existe una cuenta registrada/i })
    ).toBeVisible();
  });

  test("routes pending users to /acceso-pendiente and blocks clinical & admin pages", async ({
    page,
  }) => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const pending = await createSeededStaffAccount({
      email: `e2e-pending+${tag}@saludinterna.test`,
      role: null,
      status: "pending",
      fullName: "Pendiente Prueba",
    });

    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill(pending.email);
    await page.getByLabel("Contraseña").fill(pending.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page).toHaveURL(/\/acceso-pendiente$/);
    await expect(
      page.getByRole("heading", { name: "Acceso pendiente" })
    ).toBeVisible();

    // Trying to access / or /admin/usuarios redirects back to /acceso-pendiente
    await page.goto("/");
    await expect(page).toHaveURL(/\/acceso-pendiente$/);
    await page.goto("/admin/usuarios");
    await expect(page).toHaveURL(/\/acceso-pendiente$/);

    // Sign out returns to /login
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("enforces strict Sysadmin privacy isolation and full user lifecycle management", async ({
    page,
    viewport,
  }) => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const sysadmin = await createSeededStaffAccount({
      email: `e2e-sysadmin+${tag}@saludinterna.test`,
      role: "sysadmin",
      status: "active",
      fullName: "Admin Sistemas",
    });
    const pendingTarget = await createSeededStaffAccount({
      email: `e2e-approve-me+${tag}@saludinterna.test`,
      role: null,
      status: "pending",
      fullName: "Dra. Pendiente",
    });
    const invitedEmail = `e2e-invited+${tag}@saludinterna.test`;

    // 1. Sysadmin logs in and lands directly on /admin/usuarios
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill(sysadmin.email);
    await page.getByLabel("Contraseña").fill(sysadmin.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page).toHaveURL(/\/admin\/usuarios$/);
    await expect(
      page.getByRole("heading", { name: "Gestión de usuarios" })
    ).toBeVisible();

    // 2. Sysadmin UI exposes zero clinical navigation or patient search
    await expect(
      page.getByPlaceholder(/Buscar paciente/i)
    ).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Pacientes" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Configuración" })).toHaveCount(
      0
    );

    // 3. Sysadmin navigating to clinical pages or APIs is strictly blocked
    await page.goto("/");
    await expect(page).toHaveURL(/\/admin\/usuarios$/);
    await page.goto("/pacientes");
    await expect(page).toHaveURL(/\/admin\/usuarios$/);

    const clinicalApiStatus = await page.evaluate(async () => {
      const res = await fetch("/api/patients");
      return res.status;
    });
    expect(clinicalApiStatus).toBe(403);

    // 4. Sysadmin invites a new Doctor account via modal
    await page.getByRole("button", { name: "Invitar usuario" }).click();
    const inviteDialog = page.getByRole("dialog", { name: "Invitar usuario" });
    await expect(inviteDialog).toBeVisible();
    await inviteDialog.getByLabel(/Correo electrónico/i).fill(invitedEmail);
    await inviteDialog.getByLabel(/Nombre completo/i).fill("Dr. Invitado");
    await inviteDialog.getByLabel(/Rol/i).selectOption("doctor");
    await inviteDialog
      .getByRole("button", { name: "Enviar invitación" })
      .click();

    await expect(inviteDialog).toBeHidden();
    await expect(page.getByText(invitedEmail).first()).toBeVisible();

    // 5. Sysadmin approves the pending user as Doctor
    const isMobile = (viewport?.width ?? 1280) < 768;
    const pendingContainer = isMobile
      ? page.locator("article", { hasText: pendingTarget.email })
      : page.locator("tr", { hasText: pendingTarget.email });

    await expect(pendingContainer).toBeVisible();
    await pendingContainer.getByRole("button", { name: "Aprobar" }).click();

    const approveDialog = page.getByRole("dialog", { name: "Aprobar usuario" });
    await expect(approveDialog).toBeVisible();
    await approveDialog.getByLabel("Rol asignado").selectOption("doctor");
    await approveDialog
      .getByRole("button", { name: "Aprobar y activar" })
      .click();
    await expect(approveDialog).toBeHidden();

    // Verify row now shows Doctor + Activo
    await expect(pendingContainer).toContainText("Doctor");
    await expect(pendingContainer).toContainText("Activo");

    // 6. Sysadmin deactivates and then reactivates the account
    await pendingContainer.getByRole("button", { name: "Desactivar" }).click();
    const deactivateDialog = page.getByRole("dialog", {
      name: "Desactivar usuario",
    });
    await expect(deactivateDialog).toBeVisible();
    await deactivateDialog
      .getByRole("button", { name: "Desactivar" })
      .click();
    await expect(deactivateDialog).toBeHidden();
    await expect(pendingContainer).toContainText("Desactivado");

    await pendingContainer.getByRole("button", { name: "Reactivar" }).click();
    const reactivateDialog = page.getByRole("dialog", {
      name: "Reactivar usuario",
    });
    await expect(reactivateDialog).toBeVisible();
    await reactivateDialog
      .getByRole("button", { name: "Reactivar cuenta" })
      .click();
    await expect(reactivateDialog).toBeHidden();
    await expect(pendingContainer).toContainText("Activo");

    // 7. Sign out and verify the newly approved Doctor can sign in and is blocked from /admin/usuarios
    await page.getByRole("button", { name: "Menú de usuario" }).click();
    await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Correo electrónico").fill(pendingTarget.email);
    await page.getByLabel("Contraseña").fill(pendingTarget.password);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Inicio" })).toBeVisible();

    await page.goto("/admin/usuarios");
    await expect(page).toHaveURL(/\/$/);

    const adminApiStatus = await page.evaluate(async () => {
      const res = await fetch("/api/admin/users");
      return res.status;
    });
    expect(adminApiStatus).toBe(403);
  });
});
