import { expect, test, type Page } from "@playwright/test";

const center = (page: Page) => page.locator('main a[data-pos="0"]');
const label = (page: Page) => page.getByText(/· \$/).locator("xpath=preceding-sibling::p");
const clips = (page: Page) => { const asked = new Set<string>(); page.on("request", (request) => { const clip = request.url().match(/portada\/(.*)\.mp4/); if (clip) asked.add(clip[1]); }); return asked; };

for (const viewport of [{ width: 320, height: 600 }, { width: 390, height: 780 }, { width: 1440, height: 900 }]) {
  test(`arrows walk every design at ${viewport.width}px, each with its name, price and demo`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const seen: string[] = [];
    for (let step = 0; step < 5; step++) {
      seen.push(await label(page).innerText());
      await expect(page.getByText(/^(XV años|Boda) · \$79\.900$/)).toBeVisible();
      await expect(page.getByRole("link", { name: "Ver demo" })).toHaveAttribute("href", (await center(page).getAttribute("href"))!);
      await page.getByRole("button", { name: "Invitación siguiente" }).click();
    }
    expect(new Set(seen).size).toBe(5);
    await expect(label(page)).toHaveText(seen[0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  });
}

test("advances alone asking for one clip at a time, and the pause button stops it", async ({ page }) => {
  const asked = clips(page);
  await page.goto("/");
  const first = await label(page).innerText();
  await expect.poll(() => asked.size).toBe(1);
  await expect(label(page)).not.toHaveText(first, { timeout: 12_000 });
  await expect.poll(() => asked.size).toBe(2);
  const second = await label(page).innerText();
  await page.getByRole("button", { name: "Pausar" }).click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(8_000);
  await expect(label(page)).toHaveText(second);
  await page.getByRole("button", { name: "Reproducir" }).click();
  await page.mouse.move(0, 0);
  await expect(label(page)).not.toHaveText(second, { timeout: 12_000 });
});

test("reduced motion keeps the first design still and downloads no clip", async ({ page }) => {
  const asked = clips(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const first = await label(page).innerText();
  await page.waitForTimeout(6_000);
  await expect(label(page)).toHaveText(first);
  await expect(page.getByRole("button", { name: /Pausar|Reproducir/ })).toHaveCount(0);
  expect(asked.size).toBe(0);
});
