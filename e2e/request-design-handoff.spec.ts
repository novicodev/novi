import { expect, test } from "@playwright/test";
test.use({ channel: "chromium" });

test("old design links preserve the existing variant through configuration", async ({ page }) => {
  await page.goto("/request?family=jardin-encantado&variant=atardecer&eventType=xv");
  await expect(page).toHaveURL(/invitaciones\/jardin-encantado\/configurar/);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.locator('[name="variantSlug"]')).toHaveValue("atardecer");
  await expect(page.locator('[name="eventType"]')).toHaveValue("xv");
  await expect(page.getByRole("region", { name: "Tu selección" })).toContainText("Jardín verde");
  await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("$59.900");
  await expect(page.getByLabel("Familia del diseño")).toHaveCount(0);
  await page.getByRole("button", { name: "Volver a configurar" }).click();
  await expect(page.getByRole("button", { name: "Continuar", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.locator('[name="variantSlug"]')).toHaveValue("atardecer");
  await expect(page.getByRole("region", { name: "Resumen de tu solicitud" })).toContainText("Atardecer");
});
