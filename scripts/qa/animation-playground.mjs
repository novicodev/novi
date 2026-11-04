/** Dev-only visual/interaction harness: no credentials, Supabase or prod fixture. */
import { chromium, webkit, devices, expect } from "@playwright/test";
import { mkdir, writeFile, rm } from "node:fs/promises";
const origin = process.env.PLAYGROUND_ORIGIN || "http://localhost:3333";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) throw new Error("Loopback only");
const output = "docs/qa/issue-333/evidence";
await mkdir(output, { recursive: true });
const report = [];
for (const [name, engine, device] of [["chromium", chromium, devices["Pixel 7"]], ["webkit", webkit, devices["iPhone 13"]]]) {
  const browser = await engine.launch(name === "webkit" && process.env.PLAYGROUND_WEBKIT_EXECUTABLE ? { executablePath: process.env.PLAYGROUND_WEBKIT_EXECUTABLE } : {});
  const context = await browser.newContext({ ...device, deviceScaleFactor: 1, reducedMotion: "no-preference" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 });
    await page.goto(`${origin}/dev/animation-playground`);
    await expect(page.locator('[data-phase="ready"]')).toBeVisible();
    await page.locator("summary").filter({ hasText: "Laboratorio" }).click();
    for (const variant of ["letter-reveal", "fold-reveal"]) {
      await page.getByLabel("Experiencia").selectOption(variant);
      await page.locator("summary").filter({ hasText: "Laboratorio" }).click();
      await page.screenshot({ path: `${output}/${name}-${variant}-${width}.jpg`, type: "jpeg", quality: 75 });
      await page.getByRole("button", { name: "Abrir invitación" }).dblclick();
      await page.waitForTimeout(1800);
      await page.screenshot({ path: `${output}/${name}-${variant}-${width}-mid.jpg`, type: "jpeg", quality: 75 });
      await expect(page.locator('[data-phase="complete"]')).toBeVisible({ timeout: 10000 });
      await expect(page.locator("#invitation-content")).toBeFocused();
      await page.screenshot({ path: `${output}/${name}-hero-${width}.jpg`, type: "jpeg", quality: 75 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.locator("summary").filter({ hasText: "Laboratorio" }).click();
      await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
      await expect(page.locator('[data-phase="ready"]')).toBeVisible();
      report.push({ engine: name, variant, width, replay: "pass", overflow: "none" });
    }
  }
  // Skip, keyboard, reset during play, switch during play, none, orientation.
  await page.getByLabel("Experiencia").selectOption("letter-reveal");
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
  await expect(page.locator('[data-phase="ready"]')).toBeVisible();
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await page.getByLabel("Experiencia").selectOption("fold-reveal");
  await expect(page.locator('[data-phase="ready"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#invitation-content")).toBeFocused();
  await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
  await page.getByRole("button", { name: "Reproducir", exact: true }).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('[data-phase="complete"]')).toBeVisible();
  await page.getByLabel("Experiencia").selectOption("none");
  await expect(page.locator('[data-part="opening"]')).toBeHidden();
  await page.getByLabel("Experiencia").selectOption("letter-reveal");
  await page.getByRole("link", { name: "Omitir · Ver contenido" }).click();
  await expect(page.locator("#invitation-content")).toBeFocused();
  await page.goto(`${origin}/dev/animation-playground#invitation-content`);
  await expect(page.locator('[data-part="opening"]')).toBeHidden();
  await page.goto(`${origin}/dev/animation-playground`);
  await page.getByRole("button", { name: "Abrir invitación" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-phase="playing"]')).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator('[data-part="opening"]')).toBeHidden();
  const noJS = await browser.newContext({ ...device, javaScriptEnabled: false });
  const staticPage = await noJS.newPage();
  await staticPage.goto(`${origin}/dev/animation-playground`);
  await expect(staticPage.getByRole("heading", { name: "Alma & Bruno" })).toBeVisible();
  await expect(staticPage.locator('[data-part="opening"]')).toBeHidden();
  expect(errors).toEqual([]);
  report.push({ engine: name, interruptions: "pass", keyboard: "pass", reducedMotion: "pass", noJS: "pass", directFragment: "pass", errors });
  await noJS.close();
  await context.close();
  // One short mobile video per variant (Chromium, no real-device claim).
  if (name === "chromium") {
    for (const variant of ["letter-reveal", "fold-reveal"]) {
      const videoContext = await browser.newContext({ ...device, deviceScaleFactor: 1, recordVideo: { dir: `${output}/video`, size: { width: 390, height: 844 } } });
      const demo = await videoContext.newPage();
      await demo.goto(`${origin}/dev/animation-playground`);
      await demo.locator("summary").filter({ hasText: "Laboratorio" }).click();
      await demo.getByLabel("Experiencia").selectOption(variant);
      await demo.locator("summary").filter({ hasText: "Laboratorio" }).click();
      await demo.waitForTimeout(400);
      await demo.evaluate(() => {
        window.frameDeltas = [];
        let previous = performance.now();
        function frame(now) {
          window.frameDeltas.push(now - previous);
          previous = now;
          if (window.frameDeltas.length < 600) window.frameRequest = requestAnimationFrame(frame);
        }
        window.frameRequest = requestAnimationFrame(frame);
      });
      await demo.getByRole("button", { name: "Abrir invitación" }).click();
      await expect(demo.locator('[data-phase="complete"]')).toBeVisible({ timeout: 10000 });
      await demo.waitForTimeout(400);
      const frames = await demo.evaluate(() => { cancelAnimationFrame(window.frameRequest); return window.frameDeltas; });
      frames.sort((a, b) => a - b);
      report.push({ engine: name, variant, emulatedFrameSample: { count: frames.length, p95ms: frames[Math.floor(frames.length * 0.95)], maxMs: frames.at(-1) } });
      await videoContext.close();
      await demo.video().saveAs(`${output}/${variant}.webm`);
    }
  }
  await browser.close();
  await writeFile(`${output}/results.json`, JSON.stringify(report, null, 2));
}
await writeFile(`${output}/results.json`, JSON.stringify(report, null, 2));
await rm(`${output}/video`, { recursive: true, force: true });
console.log(JSON.stringify(report, null, 2));
