import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
process.on("uncaughtException", (e) => { console.log(out.join("\n")); console.log("Error:", e.message.slice(0, 500)); process.exit(1); });
const slug = process.argv[2], b = await chromium.launch({ channel: "chrome" }), errors = [], out = [];
const ok = (n, v) => out.push(`${v ? "BIEN" : "MAL"} ${slug} ${n}`);
const p = await (await b.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage();
p.on("pageerror", (e) => errors.push(e.message));
await p.addInitScript(() => { const add = () => { const s = document.createElement("style"); s.textContent = 'aside[aria-labelledby="advertising-title"]{display:none!important}:root{--consent-space:0px!important}'; document.documentElement.append(s); }; document.documentElement ? add() : document.addEventListener("DOMContentLoaded", add); });
const send = async (name, o = {}) => { const s = (await p.screenshot({ type: "jpeg", quality: 60, scale: "css", ...o })).toString("base64"); for (let i = 0; i < s.length; i += 8000) out.push(`IMG ${slug}-${name} ${s.slice(i, i + 8000)}`); };
await p.goto("http://localhost:3000/invitaciones"); await p.waitForTimeout(600);
const card = p.locator("article", { has: p.locator(`a[href="/invitaciones/${slug}/demo"]`) }); ok("tarjeta", await card.count() === 1); out.push(`# ${slug} ${(await card.innerText()).replace(/\s+/g, " ")}`);
if (slug === "vitral") { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 250)); } scrollTo(0, 0); }); await p.waitForTimeout(800); await send("catalogo", { fullPage: true }); }
await card.getByRole("link", { name: /^Ver demo/ }).tap(); await p.waitForURL(`**/${slug}/demo`); await p.waitForSelector("[data-live],[data-sewn]"); await p.waitForTimeout(6000);
const choose = p.getByRole("link", { name: "Quiero esta" }); ok("botón a la vista en la portada", await choose.isVisible()); await send("a-portada");
for (const id of await p.$$eval("[data-scene]", (n) => n.map((e) => e.dataset.scene))) {
  await p.evaluate((scene) => { const e = document.querySelector(`[data-scene="${scene}"]`), { top, bottom } = e.getBoundingClientRect(), r = e.dataset.rest; scrollTo({ top: scrollY + (r ? top + r * innerHeight : bottom - innerHeight), behavior: "instant" }); }, id); await p.waitForTimeout(1300);
  const hits = await p.evaluate((scene) => { const c = [...document.querySelectorAll("a")].find((a) => a.textContent === "Quiero esta").getBoundingClientRect(), song = document.querySelector('button[aria-label*="la canci"]')?.getBoundingClientRect(), hit = (r) => r.width && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top;
    const texts = []; for (const e of document.querySelectorAll(`[data-scene="${scene}"] :is(h1,h2,p,a,input,button,label)`)) { const g = document.createRange(); g.selectNodeContents(e); if ([...g.getClientRects(), ...(e.matches("a,input,button") ? [e.getBoundingClientRect()] : [])].some(hit)) texts.push((e.textContent || e.tagName).slice(0, 40)); }
    return { texts, song: song ? hit(song) : null }; }, id);
  ok(`${id}: tapa ${JSON.stringify(hits.texts)} canción ${hits.song}`, !hits.texts.length && !hits.song); if (hits.texts.length || id === "rsvp" || id === "countdown") await send(`b-${id}`);
}
const at = () => p.evaluate(() => { const c = [...document.querySelectorAll("a")].find((a) => a.textContent === "Quiero esta"), r = c.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { mio: e === c, encima: e && e.outerHTML.slice(0, 220), r: [r.x, r.y, r.width, r.height].map(Math.round), z: e && getComputedStyle(e).zIndex }; });
const seen = await at(); ok(`el botón recibe el toque en la respuesta ${JSON.stringify(seen)}`, seen.mio); await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(1200); const first = await at(); ok(`el botón recibe el toque en la portada ${JSON.stringify(first)}`, first.mio);
await choose.tap({ timeout: 6000 }).catch((e) => { out.push(`Error ${e.message.slice(0, 1500).replace(/\n/g, " / ")}`); return choose.evaluate((a) => a.click()); }); await p.waitForURL("**/configurar?**"); await p.waitForTimeout(1200); await send("c-configurar", { fullPage: true });
const text = await p.locator("main").innerText(); ok("ofrece música, galería y gestión, sin sobre", /Música/.test(text) && /Galería de fotos/.test(text) && /Gestión de invitados/.test(text) && !/Sobre animado/.test(text)); ok("precio base $59.900", /59\.900/.test(text));
for (const n of [/Añadir música/, /Añadir galería/, /Añadir gestión/]) await p.getByRole("checkbox", { name: n }).check(); ok("total con todo $114.600", /114\.600/.test(await p.locator("main").innerText()));
await p.getByRole("button", { name: "Continuar", exact: true }).tap(); await p.waitForURL("**/request?**"); await p.waitForTimeout(800); const req = await p.locator("main").innerText(); ok("la solicitud lleva el diseño y el total", /N°1[2-5]/.test(req) && /114\.600/.test(req)); await send("d-solicitud", { fullPage: true });
await p.goto(`http://localhost:3000/request?family=${slug}&configured=1&addons=music,animated-envelope`); ok(`un enlace con sobre vuelve a configurar (${p.url().split("3000")[1]})`, /configurar\?.*addons=music&/.test(p.url()));
ok(`sin errores ${errors.join(" | ")}`, !errors.length); for (const line of out) process.stdout.write(line.startsWith("IMG") ? line.replace("IMG ", "IMG ") + "\n" : line + "\n"); await b.close();
