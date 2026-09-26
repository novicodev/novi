import { expect, test } from "@playwright/test";

test("editar la selección conserva los datos ya escritos en la solicitud", async ({ page }) => {
  await page.goto("/request?family=jardin-encantado&variant=atardecer&eventType=xv");
  await expect(page.locator('[name="variantSlug"]')).toHaveValue("atardecer");
  await expect(page.locator('[name="eventType"]')).toHaveValue("xv");

  await page.locator('[name="contactName"]').fill("Ana Pérez");
  await page.locator('[name="contactValue"]').fill("ana@example.com");
  await page.locator('[name="eventDate"]').fill("2030-06-15");
  await page.locator('[name="message"]').fill("Una celebración íntima");

  await page.getByLabel("Familia del diseño").selectOption("vino-editorial");

  await expect(page.getByText("Vino editorial · Vino tipográfico")).toBeVisible();
  await expect(page.locator('[name="variantSlug"]')).toHaveValue("vino-tipografico");
  await expect(page.locator('[name="contactName"]')).toHaveValue("Ana Pérez");
  await expect(page.locator('[name="contactValue"]')).toHaveValue("ana@example.com");
  await expect(page.locator('[name="eventDate"]')).toHaveValue("2030-06-15");
  await expect(page.locator('[name="message"]')).toHaveValue("Una celebración íntima");
});
