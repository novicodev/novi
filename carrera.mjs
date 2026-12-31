import { chromium } from "@playwright/test";
const slug = process.argv[2], b = await chromium.launch({ channel: "chrome" });
for (const [d, rate] of [[slug, 1], [slug, 4], ["dalia-coral", 4], ["olivo", 4]]) for (let i = 0; i < 4; i++) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); const s = await c.newCDPSession(p); await s.send("Emulation.setCPUThrottlingRate", { rate });
  await p.goto(`http://localhost:3000/invitaciones/${d}/demo`); const t0 = Date.now();
  const est = () => p.evaluate(() => { const f = document.querySelector("[data-t=field]"); return `viva=${!!document.querySelector("[data-live]")} react=${Object.keys(f).some((k) => k.startsWith("__reactProps"))} valor=${f.value} estado=${document.querySelector("[data-t=status]").textContent.slice(0, 26)} y=${Math.round(scrollY)}/${document.body.scrollHeight}`; });
  await p.waitForTimeout(2500); const a = await est(); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); const t1 = Date.now();
  await p.locator('[data-scene="rsvp"] input').first().fill("Camila"); const t2 = Date.now(), m = await est(); await p.getByText("Sí, ahí estaré").first().click(); const t3 = Date.now(); await p.waitForTimeout(700);
  console.log(`# ${d} x${rate} | antes ${a} | fill ${t2 - t1}ms ${m} | clic ${t3 - t2}ms ${await est()}`); await c.close(); }
process.exit(0);
