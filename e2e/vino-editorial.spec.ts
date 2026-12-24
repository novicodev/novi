import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, contextOptions: { reducedMotion: "no-preference" } });
const demo = "/invitaciones/vino-editorial/demo";

test("the welcome fades in once without flashing before the threshold", async ({ page }) => {
  await page.goto(demo);
  const welcome = page.locator("#celebracion");
  await expect(welcome).toHaveCSS("opacity", "0");
  await page.emulateMedia({ media: "print" });
  await expect(welcome).toHaveCSS("opacity", "1");
  await page.emulateMedia({ media: "screen" });
  const enter = (pixels: number) => welcome.evaluate((element, px) => {
    scrollBy({ top: element.getBoundingClientRect().top - innerHeight + px, behavior: "instant" });
  }, pixels);
  await enter(180);
  await expect(welcome).toHaveCSS("opacity", "0");
  await enter(300);
  await expect(welcome).toHaveCSS("opacity", "1");
  await enter(0);
  await enter(180);
  await expect(welcome).toHaveCSS("opacity", "1");
});

for (const mode of ["no script", "reduced motion", "blocked chunks"]) {
  test(`the entire invitation starts visible with ${mode}`, async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: mode !== "no script", reducedMotion: mode === "reduced motion" ? "reduce" : "no-preference" });
    if (mode === "blocked chunks") await page.route("**/*.js*", route => route.abort());
    await page.goto(demo);
    await expect(page.locator("#celebracion")).toBeVisible();
    for (const section of await page.locator("main [data-reveal]").all()) await expect(section).toHaveCSS("opacity", "1");
    await page.close();
  });
}
