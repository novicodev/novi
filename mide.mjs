import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
const V = { olivo: "", "olivo-sin-luz": '[data-scene] canvas[style*="multiply"]{display:none!important}', "olivo-sin-mezcla": '[data-scene] canvas[style*="multiply"]{mix-blend-mode:normal!important;opacity:.2}', "olivo-sin-lienzos": "[data-scene] canvas{display:none!important}", vitral: "", "dalia-coral": "", "jardin-de-papel": "" };
for (const [name, css] of Object.entries(V)) {
  const slug = name.replace(/-sin-.*/, ""), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage(), out = [];
  await p.goto(`http://localhost:3000/dev/${slug}?caso=completo`); await p.waitForSelector("[data-live]"); if (css) await p.addStyleTag({ content: css }); await p.waitForTimeout(2500);
  await (await c.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  for (const id of await p.$$eval("[data-scene]", (n) => n.map((e) => e.dataset.scene))) out.push(`${id} ${await p.evaluate(async (scene) => {
    const { top, height } = document.querySelector(`[data-scene="${scene}"]`).getBoundingClientRect(), from = scrollY + top - innerHeight * 0.7, steps = 40, times = [];
    scrollTo({ top: from, behavior: "instant" }); await new Promise((r) => setTimeout(r, 400));
    for (let i = 1, last = performance.now(); i <= steps; i++) { scrollTo({ top: from + (height * i) / steps, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - last); last = now; }
    times.sort((a, z) => a - z); return `${Math.round(times[20])}/${Math.round(times[36])}`;
  }, id)}`);
  console.log(`# RITMO ${name}: ${out.join(", ")}`); await c.close();
}
await b.close();
