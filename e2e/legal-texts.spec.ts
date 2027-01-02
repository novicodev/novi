import { expect, test } from "@playwright/test";

/** :3102 has an invented seller; :3100 has none, like production until the owner completes the details. */
for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  test(`publishes both legal texts with the seller's details at ${viewport.width}px`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    for (const path of ["condiciones", "privacidad"]) {
      await page.goto(`http://127.0.0.1:3102/${path}`);
      await expect(page.getByText("Vendedora Ficticia")).toBeVisible();
      await expect(page.getByText("900.123.456-8").first()).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      const reject = page.getByRole("button", { name: "Rechazar", exact: true });
      if (await reject.isVisible()) await reject.click();
      await page.screenshot({ path: info.outputPath(`${path}-${viewport.width}.png`), fullPage: true });
    }
    await page.getByRole("link", { name: "condiciones de venta" }).click();
    await expect(page).toHaveURL(/\/condiciones$/);
  });
}

test("publishes nothing new while the details are missing", async ({ page }) => {
  expect((await page.goto("/condiciones"))?.status()).toBe(404);
  await page.goto("/privacidad");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Política");
  await expect(page.getByText("NIT")).toHaveCount(0);
});
