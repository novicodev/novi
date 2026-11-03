import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const output = process.argv[2] ?? "/tmp/novi-324-luz-qa";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ["--disable-dev-shm-usage"] });
const results = [];
try {
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    const failed = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("response", r => { if (r.status() >= 400) failed.push({ url: r.url(), status: r.status() }); });
    const response = await page.goto("http://127.0.0.1:3324/invitaciones/luz-de-gracia/demo");
    await page.locator("h1").waitFor();
    await page.evaluate(async () => {
      for (const image of document.images) { image.loading = "eager"; }
      await document.fonts.ready;
      await Promise.all([...document.images].map(i => i.decode()));
    });
    await page.screenshot({ path: `${output}/luz-${width}.png`, fullPage: true });
    const metrics = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      headings: [...document.querySelectorAll("h1,h2")].map(e => e.textContent),
      images: [...document.images].map(i => ({ width: i.naturalWidth, height: i.naturalHeight, alt: i.alt })),
      maps: [...document.querySelectorAll('a[href*="google.com/maps"]')].length,
      rsvp: document.querySelectorAll('a[href*="wa.me"]').length,
      fonts: document.fonts.status,
      timing: performance.getEntriesByType("navigation").map(n => ({ domContentLoaded: n.domContentLoadedEventEnd, load: n.loadEventEnd })),
    }));
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => ({ tag: document.activeElement.tagName, text: document.activeElement.textContent, outline: getComputedStyle(document.activeElement).outlineStyle }));
    await page.getByRole("button", { name: "Rechazar", exact: true }).click();
    const continuation = page.getByRole("link", { name: "Entrar a la invitación" });
    await continuation.focus();
    await page.keyboard.press("Enter");
    const interaction = { hash: new URL(page.url()).hash, maps: await page.locator('a[href*="google.com/maps"]').evaluateAll(links => links.map(a => ({ href: a.href, target: a.target, rel: a.rel }))) };
    results.push({ width, status: response.status(), metrics, focus, interaction, errors, failed });
    await context.close();
  }
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3324/invitaciones/luz-de-gracia/demo");
  results.push({ noJS: { heading: await page.locator("h1").innerText(), moments: await page.locator('[data-beat="ceremony"]').innerText(), date: await page.locator('[data-beat="date"]').innerText() } });
  await context.close();
  const fallback = await browser.newContext({ viewport: { width: 390, height: 900 } });
  await fallback.route("**/_next/image?**", r => r.abort());
  const fallbackPage = await fallback.newPage();
  await fallbackPage.goto("http://127.0.0.1:3324/invitaciones/luz-de-gracia/demo");
  await fallbackPage.screenshot({ path: `${output}/luz-failed-images-390.png`, fullPage: true });
  results.push({ failedImages: { headingVisible: await fallbackPage.locator("h1").isVisible(), overflow: await fallbackPage.evaluate(() => document.documentElement.scrollWidth > innerWidth) } });
  await fallback.close();
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2) + "\n");
} finally { await browser.close(); }
