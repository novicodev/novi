import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.env.CINEMATIC_URL ?? "http://localhost:3119";
const destination = "docs/qa/cinematic-u2";
await mkdir(`${destination}/captures`, { recursive: true });
const browser = await chromium.launch();
const report = [];
for (const width of [320, 390, 768, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, recordVideo: width === 390 ? { dir: `${destination}/video`, size: { width: 390, height: 900 } } : undefined });
  if (width === 1440) await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
  await context.addInitScript(() => {
    window.studyMetrics = { shifts: 0, longTasks: [], frames: [] };
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.studyMetrics.shifts += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver(list => {
      window.studyMetrics.longTasks.push(...list.getEntries().map(entry => entry.duration));
    }).observe({ type: "longtask", buffered: true });
  });
  const page = await context.newPage();
  const errors = [], posts = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (request.method() === "POST") posts.push(request.url()); });
  assert.equal((await page.goto(`${base}/dev/xv-cinematic-full`)).status(), 200);
  await page.locator('[data-motion="true"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  // Hide only the framework development indicator in review captures.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const save = async label => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}: ${label} overflow`);
    if ([390, 1440].includes(width)) await page.screenshot({ path: `${destination}/captures/${width}-${label}.png` });
  };
  for (const id of ["opening", "presentation", "date", "celebration", "details", "gallery", "rsvp"]) {
    const element = page.locator(`#${id}`);
    await element.evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY));
    await page.waitForTimeout(160);
    await save(id);
    if (["opening", "date", "gallery"].includes(id)) {
      const bounds = await element.evaluate(node => ({ top: node.getBoundingClientRect().top + scrollY, height: node.offsetHeight }));
      for (const [phase, progress] of [["middle", .5], ["end", 1]]) {
        await page.evaluate(({ top, height, progress }) => scrollTo(0, top + Math.max(0, height - innerHeight) * progress), { ...bounds, progress });
        await page.waitForTimeout(160);
        await save(`${id}-${phase}`);
      }
    } else {
      const height = await element.evaluate(node => node.offsetHeight);
      if (height > 900) {
        await element.evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY + node.offsetHeight - innerHeight));
        await page.waitForTimeout(160);
        await save(`${id}-end`);
      }
    }
  }
  await page.getByRole("region", { name: "Cuenta regresiva", exact: true }).evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY - 60));
  await page.waitForTimeout(160);
  await save("countdown");
  await page.locator("footer").evaluate(node => scrollTo(0, node.getBoundingClientRect().bottom + scrollY - innerHeight));
  await page.waitForTimeout(160);
  await save("closing");
  // Continuous native scrolling forward and back: video/trace records the actual progression.
  const scrolling = await page.evaluate(async width => {
    const frames = [];
    const end = document.documentElement.scrollHeight - innerHeight;
    for (const direction of [1, -1]) {
      let previous = performance.now();
      await new Promise(resolve => {
        const start = performance.now();
        function step(now) {
          frames.push(now - previous);
          previous = now;
          const fraction = Math.min(1, (now - start) / (width === 390 ? (direction === 1 ? 18000 : 8000) : width === 1440 ? 10000 : 2000));
          scrollTo(0, end * (direction === 1 ? fraction : 1 - fraction));
          if (fraction < 1) requestAnimationFrame(step); else resolve();
        }
        requestAnimationFrame(step);
      });
    }
    frames.sort((a, b) => a - b);
    return { frameCount: frames.length, frameIntervalP95: frames[Math.floor(frames.length * .95)] };
  }, width);
  const image = page.getByRole("link", { name: /Ampliar fotografía 2/ });
  await image.focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog[open]").waitFor();
  await save("gallery-dialog");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest("dialog"))), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog").evaluate(node => node.open), false);
  assert.equal(await image.evaluate(node => document.activeElement === node), true);
  await page.locator('#rsvp input[value="yes"]').check();
  assert.equal(await page.locator('#rsvp input[value="yes"]').isChecked(), true);
  await save("rsvp-selected");
  assert.equal(await page.getByText(/Asistencia confirmada|Respuesta guardada/).count(), 0);
  await page.getByRole("button", { name: "Pausar movimiento" }).click();
  await page.locator('[data-motion="false"]').waitFor();
  assert.equal(await page.locator('#opening > div').evaluate(node => getComputedStyle(node).position), "relative");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Activar movimiento" }).click();
  await page.locator('[data-motion="false"]').waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(posts, []);
  const metrics = await page.evaluate(() => window.studyMetrics);
  report.push({ width, ...scrolling, ...metrics, errors, posts });
  if (width === 1440) await context.tracing.stop({ path: `${destination}/desktop-trace.zip` });
  const recording = page.video();
  await context.close();
  if (width === 390) await rename(await recording.path(), `${destination}/mobile-tour.webm`);
  console.log(`${width}: journey, intermediate states, gallery keyboard/focus, RSVP preview, static and reduced motion OK`);
}
for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${base}/dev/xv-cinematic-full`);
  await page.locator('[data-motion="false"]').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.close();
}
for (const width of [768, 1440]) {
  const compact = await browser.newPage({ viewport: { width, height: 700 } });
  await compact.goto(`${base}/dev/xv-cinematic-full`);
  await compact.locator('[data-motion="true"]').waitFor();
  assert.equal(await compact.locator("#gallery > div").evaluate(node => getComputedStyle(node).position), "relative");
  assert.equal(await compact.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await compact.close();
}
const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
await noJs.goto(`${base}/dev/xv-cinematic-full`);
assert.equal(await noJs.locator('[data-study]').getAttribute('data-motion'), null);
for (const id of ["opening", "presentation", "date", "celebration", "details", "gallery", "rsvp"]) assert.equal(await noJs.locator(`#${id}`).isVisible(), true);
assert.equal(await noJs.getByRole("link", { name: /Ampliar fotografía 1/ }).getAttribute("href"), "/experiments/xv-cinematic-v1/iris.webp");
await noJs.close();
const fallback = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
await fallback.route("**/experiments/xv-cinematic-v1/**", route => route.abort());
await fallback.goto(`${base}/dev/xv-cinematic-full`);
await fallback.locator('[data-motion="false"]').waitFor();
assert.equal(await fallback.locator("#cinematic-name").isVisible(), true);
assert.equal(await fallback.locator("#rsvp-title").isVisible(), true);
await fallback.evaluate(() => {
  document.querySelector('[data-study]').dataset.longName = "true";
  document.querySelector("h1").textContent = "María Alejandra de los Ángeles";
});
assert.equal(await fallback.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await fallback.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
await fallback.screenshot({ path: `${destination}/captures/390-static-media-failure-long-name.png` });
await fallback.close();
await browser.close();
await writeFile(`${destination}/browser-results.json`, JSON.stringify({ conditions: "Linux Chromium, 900px height, unthrottled localhost Next dev; not physical mobile/FPS evidence", report }, null, 2));
console.log("Short viewports and no-JS reading baseline OK");
