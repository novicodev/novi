import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.env.CINEMATIC_URL ?? "http://localhost:3119";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  window.motionWork = { reads: {}, writes: {} };
  const read = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const passage = this.getAttribute("data-passage");
    if (passage) window.motionWork.reads[passage] = (window.motionWork.reads[passage] ?? 0) + 1;
    return read.call(this);
  };
  const write = CSSStyleDeclaration.prototype.setProperty;
  CSSStyleDeclaration.prototype.setProperty = function (name, value, priority) {
    if (["--o", "--d", "--g", "--line"].includes(name)) window.motionWork.writes[name] = (window.motionWork.writes[name] ?? 0) + 1;
    return write.call(this, name, value, priority);
  };
});
await page.goto(`${base}/dev/xv-cinematic-full`);
await page.evaluate(() => document.fonts.ready);
await page.locator("#rsvp").evaluate(node => scrollTo(0, node.offsetTop + 100));
await page.waitForTimeout(400);
await page.evaluate(() => { window.motionWork = { reads: {}, writes: {} }; });
for (let index = 0; index < 10; index++) {
  await page.evaluate(index => scrollBy(0, index % 2 ? 10 : -10), index);
  await page.waitForTimeout(35);
}
const idle = await page.evaluate(() => window.motionWork);
assert.deepEqual(idle, { reads: {}, writes: {} }, "RSVP must not repeatedly measure offscreen passages");
await page.locator("#opening").evaluate(node => scrollTo(0, node.offsetTop + 100));
await page.waitForTimeout(250);
await page.evaluate(() => { window.motionWork = { reads: {}, writes: {} }; });
for (let index = 0; index < 10; index++) {
  await page.evaluate(() => scrollBy(0, 4));
  await page.waitForTimeout(35);
}
const active = await page.evaluate(() => window.motionWork);
assert.deepEqual(Object.keys(active.reads), ["opening"]);
assert.deepEqual(Object.keys(active.writes), ["--o"]);
// A jump past all scenes and reverse entry must restore the visible progress.
await page.locator("#rsvp").evaluate(node => scrollTo(0, node.offsetTop + 100));
await page.waitForTimeout(200);
await page.locator("#date").evaluate(node => scrollTo(0, node.offsetTop + node.offsetHeight - innerHeight));
await page.waitForTimeout(200);
assert.ok(Math.abs(await page.locator("#date").evaluate(node => Number(node.style.getPropertyValue("--d"))) - 1) < .002);
await page.locator("#date").evaluate(node => scrollTo(0, node.offsetTop));
await page.waitForTimeout(200);
assert.ok(Math.abs(await page.locator("#date").evaluate(node => Number(node.style.getPropertyValue("--d")))) < .002);

// Attribute paint/style/layout cost to actual passages using DevTools timeline events.
const session = await page.context().newCDPSession(page);
const profiles = [];
for (const id of ["opening", "date", "gallery"]) {
  await page.locator(`#${id}`).evaluate(node => scrollTo(0, node.offsetTop));
  await page.waitForTimeout(250);
  const events = [];
  const receive = data => events.push(...data.value);
  session.on("Tracing.dataCollected", receive);
  const finished = new Promise(resolve => session.once("Tracing.tracingComplete", resolve));
  await session.send("Tracing.start", { categories: "devtools.timeline", transferMode: "ReportEvents" });
  await page.locator(`#${id}`).evaluate(async node => {
    const startY = node.offsetTop;
    const distance = node.offsetHeight - innerHeight;
    await new Promise(resolve => {
      const start = performance.now();
      function step(now) {
        const progress = Math.min(1, (now - start) / 3000);
        scrollTo(0, startY + distance * progress);
        if (progress < 1) requestAnimationFrame(step); else resolve();
      }
      requestAnimationFrame(step);
    });
  });
  await session.send("Tracing.end");
  await finished;
  session.off("Tracing.dataCollected", receive);
  const totals = {};
  for (const event of events) if (["Paint", "Layout", "UpdateLayoutTree"].includes(event.name) && event.dur) {
    totals[event.name] = (totals[event.name] ?? 0) + event.dur / 1000;
  }
  profiles.push({ passage: id, eventDurationsMs: totals });
}
await page.close();
for (const width of [390, 1440]) {
  const sample = await browser.newPage({ viewport: { width, height: 900 } });
  for (const fixture of ["no-cover", "single-photo", "alternate-date"]) {
    const errors = [];
    sample.on("pageerror", error => errors.push(error.message));
    await sample.goto(`${base}/dev/xv-cinematic-full?fixture=${fixture}`);
    await sample.evaluate(() => document.fonts.ready);
    await sample.addStyleTag({ content: "nextjs-portal {display:none!important}" });
    if (fixture === "no-cover") {
      assert.equal(await sample.locator("#opening img").count(), 0);
      assert.equal(await sample.locator("#gallery").count(), 0);
    }
    if (fixture === "single-photo") assert.equal(await sample.locator('#opening img').getAttribute('src'), '/experiments/xv-cinematic-v1/portrait.webp');
    if (fixture === "alternate-date") {
      await sample.locator("#date").evaluate(node => scrollTo(0, node.offsetTop));
      assert.match(await sample.locator("#date").innerText(), /febrero/);
      assert.match(await sample.locator("#celebration").innerText(), /18 de febrero de 2028/);
    }
    await sample.waitForTimeout(1300);
    assert.equal(await sample.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await sample.screenshot({ path: `docs/qa/cinematic-u2/captures/${width}-review-${fixture}.png` });
  }
  await sample.close();
}
await writeFile("docs/qa/cinematic-u2/review-profile.json", JSON.stringify({ conditions: "Linux Chromium localhost dev, desktop 1440x900, 3s per passage; timeline event totals are not hardware-mobile FPS", idle, active, profiles }, null, 2));
await browser.close();
console.log(JSON.stringify({ idle, active, profiles }));
