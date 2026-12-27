import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test"), b = await chromium.launch({ channel: "chrome" });
for (const [name, css] of [["normal", ""], ["sin grano", 'div[style*="90px"]{display:none!important}'], ["sin fondo", "canvas:first-child{display:none!important}"], ["sin parada", "canvas:nth-child(2){display:none!important}"], ["sin lienzos", "canvas,div[style*='90px']{display:none!important}"]]) for (const dpr of [2]) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.goto(process.argv[2]); await p.waitForSelector("[data-live]"); if (css) await p.addStyleTag({ content: css }); await p.waitForTimeout(5500);
  await (await c.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const out = [];
  for (const id of ["message", "date", "gifts"]) out.push(`${id} ${await p.evaluate(async (scene) => { const { top, height } = document.querySelector(`[data-scene="${scene}"]`).getBoundingClientRect(), from = scrollY + top - innerHeight * 0.7, times = [], work = []; scrollTo({ top: from, behavior: "instant" }); await new Promise((r) => setTimeout(r, 400)); for (let i = 1, last = performance.now(); i <= 40; i++) { scrollTo({ top: from + (height * i) / 40, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - last); last = now; } times.sort((x, y) => x - y); return `${Math.round(times[20])}/${Math.round(times[36])}`; }, id)}`);
  console.log(`BIEN ${name} x${dpr}: ${out.join(", ")}`); await c.close();
}
await b.close();
