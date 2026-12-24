import { expect, test } from "@playwright/test";

test.describe("Application initialization smoke tests", () => {
  test("renders Salud Interna home page in Spanish with no runtime errors", async ({
    page,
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

    await page.goto("/");

    await expect(page).toHaveTitle("Salud Interna");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(
      page.getByRole("heading", { name: "Salud Interna" })
    ).toBeVisible();
    await expect(page.getByText("Sistema de gestión clínica")).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
