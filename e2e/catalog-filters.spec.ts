import { expect, test } from "@playwright/test";

const names = { events: "Filtrar por celebración", lines: "Filtrar por línea" };

test("celebration and line filters preserve curated results, URL history and commercial intent", async ({ page }) => {
  await page.goto("/invitaciones");
  const events = page.getByRole("navigation", { name: names.events }), lines = page.getByRole("navigation", { name: names.lines });
  const all = await page.locator("article").count();
  await expect(events.getByRole("link")).toHaveText([`XV años ${all}`, /^Bodas \d+$/]);
  await expect(events.getByRole("link", { name: /^XV años/ })).toHaveAttribute("aria-current", "page");
  await events.getByRole("link", { name: /^Bodas/ }).click();
  await expect(page).toHaveURL(/evento=boda$/);
  await expect(events.getByRole("link", { name: /^Bodas/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("article")).toHaveCount(3);
  await expect(lines).toHaveCount(0);
  await page.reload();
  await expect(page.locator("article")).toHaveCount(3);
  await events.getByRole("link", { name: /^XV años/ }).click();
  await expect(page.locator("article")).toHaveCount(all);
  await lines.getByRole("link", { name: /^En movimiento/ }).click();
  await expect(page).toHaveURL(/evento=xv&linea=en-movimiento$/);
  const moving = await page.locator("article video").count();
  await expect(page.locator("article")).toHaveCount(moving);
  await lines.getByRole("link", { name: /^Clásicas/ }).click();
  await expect(page).toHaveURL(/linea=clasicas$/);
  await expect(page.locator("article")).toHaveCount(all - moving);
  await page.goBack();
  await expect(page).toHaveURL(/linea=en-movimiento$/);
  await expect(page.locator("article")).toHaveCount(moving);
  await page.goForward();
  await expect(page.locator("article")).toHaveCount(all - moving);
  await page.locator("article").first().getByRole("link", { name: /^Pedir/ }).click();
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
  await expect(page.getByRole("status")).toHaveText("Bodas: 3 diseños");
  await page.getByRole("link", { name: /^Pedir.*Olivo/ }).click();
  await expect(page).toHaveURL(/\/invitaciones\/olivo\/configurar\?.*eventType=boda/);
  await page.goto("/request?design=jardin-encantado&variant=atardecer&eventType=boda");
  await expect(page).toHaveURL(/\/configurar\?variant=atardecer&eventType=boda/);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByLabel("Tipo de evento", { exact: true })).toHaveValue("boda");
  await expect(page.locator('input[name="variantSlug"]')).toHaveValue("atardecer");
});

test("the filters stay at hand and restart the results from further down", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 760 }, { width: 1440, height: 860 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/invitaciones");
    await page.getByRole("button", { name: "Rechazar", exact: true }).click({ timeout: 3000 }).catch(() => {});
    const bar = page.getByRole("navigation", { name: names.events }).locator("../.."), results = bar.locator("+ *");
    const gap = async () => { const [a, b] = [await bar.boundingBox(), await results.boundingBox()]; return [Math.round(a!.y), Math.round(b!.y - a!.height)]; };
    // From the top of the page, filtering moves nothing.
    await page.getByRole("link", { name: /^Clásicas/ }).click();
    await expect(page).toHaveURL(/linea=clasicas$/);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.mouse.wheel(0, 900);
    await expect.poll(gap).toEqual([0, expect.any(Number)]);
    for (const name of [/^En movimiento/, /^Bodas/, /^XV años/]) {
      await bar.getByRole("link", { name }).click();
      await expect(bar.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
      const [top, distance] = await gap();
      expect(top).toBe(0);
      expect(Math.abs(distance)).toBeLessThanOrEqual(1);
    }
  }
});

test("unknown, repeated and empty categories resolve safely; previews stay out of the catalog", async ({ page }) => {
  for (const query of ["evento=unknown", "evento=", "evento=xv&evento=boda"]) {
    await page.goto(`/invitaciones?${query}`);
    await expect(page.getByRole("link", { name: /^XV años/ })).toHaveAttribute("aria-current", "page");
  }
  await page.goto("/invitaciones?evento=cumpleanos");
  await expect(page.getByRole("status")).toHaveText("Cumpleaños: 0 diseños");
  await expect(page.getByText(/Todavía no hay diseños disponibles/)).toBeVisible();
  await page.goto("/invitaciones?evento=first-communion");
  await expect(page.getByRole("status")).toHaveText("Primera Comunión: 0 diseños");
  await expect(page.getByRole("link", { name: /^Pedir/ })).toHaveCount(0);
});

for (const width of [320, 390, 768, 1440]) {
  test(`filters have keyboard focus and no overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/invitaciones");
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    const filters = page.getByRole("navigation", { name: names.events });
    const xv = filters.getByRole("link", { name: /^XV años/ }), boda = filters.getByRole("link", { name: /^Bodas/ });
    await xv.focus();
    await expect(xv).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(boda).toBeFocused();
    expect(await boda.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/evento=boda$/);
    for (const query of ["xv", "xv&linea=en-movimiento", "xv&linea=clasicas", "boda", "first-communion", "cumpleanos"]) {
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
  await page.getByRole("link", { name: /^Clásicas/ }).click();
  await expect(page).toHaveURL(/evento=xv&linea=clasicas$/);
  await expect(page.locator("article video")).toHaveCount(0);
  await page.getByRole("link", { name: /^Pedir/ }).first().click();
  await expect(page).toHaveURL(/eventType=xv/);
  await context.close();
});
