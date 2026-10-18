/** Local Astro reference capture for #296; run its preview on 127.0.0.1:4329 first. */
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const directory = "docs/qa/issue-296";
mkdirSync(directory, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const measurements = [];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 768 ? 1024 : 900 });
    await page.goto("http://127.0.0.1:4329/invitaciones/rosa-ceremonial/demo/");
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) throw new Error(`Astro reference overflows at ${width}px`);
    await page.screenshot({ path: `${directory}/astro-${width}.png`, fullPage: true });
    measurements.push({ width, overflow });
  }
  writeFileSync(`${directory}/astro-measurements.json`, `${JSON.stringify(measurements, null, 2)}\n`);
} finally {
  await browser.close();
}
