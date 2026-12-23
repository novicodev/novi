import { expect, test } from "@playwright/test";

test("celebration filters preserve curated results, URL history and commercial intent", async ({ page }) => {
  await page.goto("/invitaciones");
  const filters = page.getByRole("navigation", { name: "Filtrar por celebración" });
  await expect(page.locator("article")).toHaveCount(6);
  await expect(filters.getByRole("link", { name: "Cumpleaños", exact: true })).toHaveCount(0);
  await expect(filters.getByRole("link", { name: "Bodas", exact: true })).toHaveCount(0);
  await filters.getByRole("link", { name: "Primera Comunión", exact: true }).click();
  await expect(page).toHaveURL(/evento=first-communion$/);
  await expect(page.locator("article")).toHaveCount(0);
  await expect(filters.getByRole("link", { name: "Primera Comunión", exact: true })).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(page.locator("article")).toHaveCount(0);
  await filters.getByRole("link", { name: "XV años", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(6);
  await page.goBack();
  await expect(page).toHaveURL(/evento=first-communion$/);
  await expect(page.locator("article")).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/evento=xv$/);
  await expect(page.locator("article")).toHaveCount(6);
  await page.locator("article").first().getByRole("link", { name: /Elegir diseño/ }).click();
  await expect(page).toHaveURL(/eventType=xv/);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page).toHaveURL(/\/request\?.*eventType=xv/);
  await expect(page.getByLabel("Tipo de evento", { exact: true })).toHaveValue("xv");
  await page.getByRole("button", { name: "Volver a configurar" }).click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByLabel("Tipo de evento", { exact: true })).toHaveValue("xv");
});

test("wedding intent and historical variants reach the request", async ({ page }) => {
  await page.goto("/invitaciones?evento=boda");
  await expect(page.getByRole("status")).toHaveText("Bodas: 0 diseños");
  await expect(page.getByRole("link", { name: /Elegir diseño/ })).toHaveCount(0);
  await page.goto("/request?design=jardin-encantado&variant=atardecer&eventType=boda");
  await expect(page).toHaveURL(/\/configurar\?variant=atardecer&eventType=boda/);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByLabel("Tipo de evento", { exact: true })).toHaveValue("boda");
  await expect(page.locator('input[name="variantSlug"]')).toHaveValue("atardecer");
});

test("unknown, repeated and empty categories resolve safely; previews stay outside sales", async ({ page }) => {
  for (const query of ["evento=unknown", "evento=", "evento=xv&evento=boda"]) {
    await page.goto(`/invitaciones?${query}`);
    await expect(page.locator("article")).toHaveCount(6);
    await expect(page.getByRole("link", { name: "Todos", exact: true })).toHaveAttribute("aria-current", "page");
  }
  await page.goto("/invitaciones?evento=cumpleanos");
  await expect(page.getByRole("status")).toHaveText("Cumpleaños: 0 diseños");
  await expect(page.getByText(/Todavía no hay diseños disponibles/)).toBeVisible();
  await page.goto("/invitaciones?evento=first-communion");
  await expect(page.getByRole("heading", { name: "Luz de Gracia" })).toBeVisible();
  await expect(page.getByText("Solicitudes disponibles próximamente.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Elegir diseño/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Ver demo/ })).toHaveAttribute("href", "/invitaciones/luz-de-gracia/demo");
});

for (const width of [320, 390, 768, 1440]) {
  test(`filters have keyboard focus and no overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/invitaciones");
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    const filters = page.getByRole("navigation", { name: "Filtrar por celebración" });
    const all = filters.getByRole("link", { name: "Todos", exact: true });
    await all.focus();
    await expect(all).toBeFocused();
    await page.keyboard.press("Tab");
    const xv = filters.getByRole("link", { name: "XV años", exact: true });
    await expect(xv).toBeFocused();
    expect(await xv.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/evento=xv$/);
    for (const query of ["xv", "boda", "first-communion", "cumpleanos"]) {
      await page.goto(`/invitaciones?evento=${query}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if ([390, 1440].includes(width) && ["boda", "first-communion"].includes(query)) {
        await page.screenshot({ path: `docs/screenshots/issue-341/${query}-${width}.png`, fullPage: true });
      }
    }
    await page.goto("/invitaciones");
    await page.screenshot({ path: `docs/screenshots/issue-341/catalog-${width}.png`, fullPage: true });
  });
}

test("filters and compatible handoff links work without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/invitaciones");
  await page.getByRole("link", { name: "XV años", exact: true }).click();
  await expect(page).toHaveURL(/evento=xv$/);
  await expect(page.locator("article")).toHaveCount(6);
  await page.getByRole("link", { name: /Elegir diseño/ }).first().click();
  await expect(page).toHaveURL(/eventType=xv/);
  await context.close();
});
