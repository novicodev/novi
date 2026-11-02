import { test, expect } from "@playwright/test";

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`Luz moments keyboard and progressive enhancement (${reducedMotion})`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion });
    const page = await context.newPage();
    await page.goto("/invitaciones/luz-de-gracia/demo");
    const section = page.locator("section:has(#luz-itinerario)");
    const list = section.getByRole("list");
    await expect(list.getByRole("listitem")).toHaveCount(2);
    const links = section.getByRole("link");
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAccessibleName(/Cómo llegar a Capilla/);
    // Reach the links using actual keyboard events, without programmatic focus.
    let reached = false;
    for (let index = 0; index < 40; index++) {
      await page.keyboard.press("Tab");
      if (await links.nth(0).evaluate((node) => node === document.activeElement)) { reached = true; break; }
    }
    expect(reached).toBe(true);
    expect(await links.nth(0).evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Tab");
    await expect(links.nth(1)).toBeFocused();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await section.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(list).toBeVisible();
    }
    await context.close();
    const noJs = await browser.newContext({ javaScriptEnabled: false, reducedMotion });
    const staticPage = await noJs.newPage();
    await staticPage.goto("/invitaciones/luz-de-gracia/demo");
    const item = staticPage.locator("section:has(#luz-itinerario) li").first();
    await expect(item).toBeVisible();
    expect(await item.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
    await noJs.close();
  });
}
