import assert from "node:assert/strict";
import { chromium, webkit } from "@playwright/test";

const base = process.env.CINEMATIC_URL ?? "http://localhost:3117";
const engines = process.env.CINEMATIC_BROWSER === "chromium" ? [chromium] : [chromium, webkit];
for (const engine of engines) {
  const browser = await engine.launch();
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    assert.equal((await page.goto(`${base}/dev/xv-cinematic`)).status(), 200);
    await page.locator('[data-motion="true"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    for (const [beat, fraction] of [["opening", 0], ["transition", .45], ["chapter", 1]]) {
      await page.locator("#opening").evaluate((element, progress) => {
        scrollTo(0, element.offsetTop + (element.offsetHeight - innerHeight) * progress);
      }, fraction);
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      if (engine === chromium && [390, 1440].includes(width)) {
        await page.screenshot({ path: `docs/experiments/xv-cinematic/qa/${width}-${beat}.png` });
      }
    }
    assert.equal(await page.getByRole("link", { name: "Continuar", exact: false }).evaluate(e => e.closest("section").inert), false);
    await page.getByRole("link", { name: "Continuar", exact: false }).focus();
    await page.keyboard.press("Enter");
    assert.equal(new URL(page.url()).hash, "#review");
    await page.evaluate(() => scrollTo(0, 0));
    await page.getByRole("button", { name: "Ver sin movimiento" }).click();
    await page.locator('[data-motion="false"]').waitFor();
    assert.equal(await page.locator("#opening").evaluate(e => getComputedStyle(e.firstElementChild).position), "relative");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Activar movimiento" }).click();
    await page.locator('[data-motion="false"]').waitFor();
    assert.deepEqual(errors, []);
    console.log(`${engine.name()} ${width}: scroll, overflow, keyboard, static toggle, reduced motion OK`);
    await page.close();
  }
  for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
    const shortPage = await browser.newPage({ viewport });
    await shortPage.goto(`${base}/dev/xv-cinematic`);
    await shortPage.locator('[data-motion="false"]').waitFor();
    assert.equal(await shortPage.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await shortPage.locator("#opening").evaluate(e => getComputedStyle(e.firstElementChild).position), "relative");
    await shortPage.close();
  }
  console.log(`${engine.name()}: short portrait/landscape static baseline OK`);
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 700 } });
  await page.goto(`${base}/dev/xv-cinematic`);
  assert.equal(await page.locator("#opening").getAttribute("data-motion"), null);
  assert.equal(await page.getByRole("heading", { name: /Hay momentos/ }).isVisible(), true);
  console.log(`${engine.name()}: no-JS reading baseline OK`);
  await browser.close();
}
