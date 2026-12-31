import { chromium } from "@playwright/test"; import { emit, jpg } from "./lib.mjs";
const slug = process.argv[2], b = await chromium.launch({ channel: "chrome" }), U = "http://localhost:3000";
for (const [n, width, height] of [["390", 390, 844], ["1440", 1440, 900]]) {
  const c = await b.newContext({ viewport: { width, height }, isMobile: width < 800, hasTouch: width < 800, deviceScaleFactor: 1 }), p = await c.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("response", (r) => { if (r.status() >= 400) errs.push(r.status() + " " + r.url()); });
  await p.addInitScript(() => { const s = document.createElement("style"); s.textContent = "[aria-labelledby=advertising-title]{display:none!important}"; const put = () => document.documentElement ? document.documentElement.append(s) : setTimeout(put, 5); put(); });
  const foto = async (k, o = {}) => emit(`${n}-${k}`, await p.screenshot({ type: "jpeg", quality: 75, ...o }));
  await p.goto(U + "/invitaciones"); await p.getByRole("button", { name: "Rechazar", exact: true }).click({ timeout: 4000 }).catch(() => {});
  const card = p.locator("article", { has: p.locator(`a[href="/invitaciones/${slug}/demo"]`) }).first(); await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500); await foto("1-tarjeta"); 
  await p.goto(U + "/invitaciones?evento=xv&linea=en-movimiento"); await p.waitForTimeout(1200); await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 250)); } scrollTo(0, 0); }); await foto("2-linea", { fullPage: true });
  await p.goto(U + `/invitaciones/${slug}/configurar?variant=medianoche&eventType=xv`); await p.waitForTimeout(1500); await foto("3-configurar", { fullPage: true });
  await p.goto(U + `/invitaciones/${slug}/demo`); await p.waitForTimeout(6000); await foto("4-demo");
  for (const [i, id] of ["transport", "reception", "gallery", "gifts", "rsvp"].entries()) { for (const _ of [1, 2]) { await p.evaluate((id) => { const e = document.querySelector(`[data-scene="${id}"]`); scrollTo({ top: scrollY + e.getBoundingClientRect().top + Number(e.dataset.rest ?? 0) * innerHeight, behavior: "instant" }); }, id); await p.waitForTimeout(700); } await p.waitForTimeout(1200); await foto(`${5 + i}-${id}`); }
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(1500); await foto("a-final");
  console.log(`# ${n} errores ${[...new Set(errs)].join(" | ") || "ninguno"}`); await c.close();
}
process.exit(0);
