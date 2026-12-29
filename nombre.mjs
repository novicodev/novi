import { createRequire } from "node:module";
const need = createRequire(process.cwd() + "/package.json"), { chromium } = need("@playwright/test"), sharp = need("sharp");
const D = process.argv[2], base = "http://localhost:3000/dev/nombre", b = await chromium.launch({ channel: "chrome" }), ok = (n, v) => console.log(`${v ? "BIEN" : "MAL"} ${n}`);
const live = !["cuento-de-hadas", "vino-editorial", "rosa-ceremonial", "xv-romantico", "luz-de-gracia"].includes(D), ready = "[data-live],[data-sewn]", token = "A".repeat(24);
const LONG = "Familia Rodríguez Hernández de la Espriella y Villamizar";
const url = (o = {}) => `${base}?${new URLSearchParams({ diseno: D, ...o })}`;
const page = async (size, mobile = true, more = {}) => { const c = await b.newContext({ viewport: { width: size[0], height: size[1] }, ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}), ...more }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", (e) => console.log("MAL error de página", e.message.slice(0, 200))); return p; };
const calm = (p) => p.addStyleTag({ content: 'aside[aria-labelledby="advertising-title"],body>footer{display:none!important}' });
const shots = {}, take = async (p, sheet, w = 300) => (shots[sheet] ??= []).push(await sharp(await p.screenshot()).resize({ width: w }).png().toBuffer());
const send = async (sheet) => { const list = shots[sheet] ?? []; if (!list.length) return; const sizes = await Promise.all(list.map((x) => sharp(x).metadata())); let left = 0; const parts = list.map((input, i) => { const at = { input, left, top: 0 }; left += sizes[i].width + 8; return at; }); const out = (await sharp({ create: { width: left, height: Math.max(...sizes.map((s) => s.height)), channels: 3, background: "#fff" } }).composite(parts).jpeg({ quality: 70 }).toBuffer()).toString("base64"); for (let i = 0; i < out.length; i += 8000) console.log(`IMG ${D}-${sheet} ${out.slice(i, i + 8000)}`); };
const open = async (p, o, wait = 5600) => { await p.goto(url(o)); await calm(p); if (live) await p.waitForSelector(ready); await p.waitForTimeout(live ? wait : 900); };
const state = (p, status, name, treatment, cupos) => p.route("**/rest/v1/rpc/get_guest_rsvp_state", (r) => r.fulfill({ json: [{ guest_name: name, treatment, cupos, status }] }));
const toReply = async (p) => { await p.evaluate(() => { const e = document.querySelector('[data-scene="rsvp"]'); if (e) scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); else document.querySelector("[data-novi-rsvp]").scrollIntoView({ block: "center", behavior: "instant" }); }); await p.waitForTimeout(2200); };
// Portadas
for (const [size, sheet, mobile] of [[[390, 844], "portada-390", true], [[360, 640], "portada-360", true], [[1440, 900], "portada-1440", false]]) {
  for (const [nombre, trato] of [["Laura", "a"], ["Laura y Andrés", "grupo"], [LONG, "fam"], ["", ""]]) { const p = await page(size, mobile); await open(p, { nombre, trato }); await take(p, sheet, mobile ? 300 : 620); if (nombre === LONG) ok(`${sheet} cabe el nombre largo`, await p.evaluate(() => { const e = document.querySelector('[data-t="guest"]'); if (!e) return true; const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1 && e.scrollWidth <= e.clientWidth + 1; })); await p.context().close(); }
  await send(sheet);
}
{ const p = await page([390, 844]); await open(p, { nombre: "Laura", trato: "a", vieja: "1" }, 500); ok("una ya publicada no nombra al invitado", !(await p.locator("main").innerText()).includes("Laura") && !(await p.content()).includes("Querida Laura")); await p.context().close(); }
// Confirmar en Novi
if (live) for (const [size, sheet, mobile] of [[[390, 744], "novi-390", true], [[360, 640], "novi-360", true], [[1440, 900], "novi-1440", false]]) {
  const p = await page(size, mobile); let saved = 0; const who = sheet === "novi-360" ? LONG : "Laura y Andrés"; await state(p, "pending", who, "grupo", 2);
  await p.route("**/rest/v1/rpc/submit_guest_rsvp", async (r) => { saved++; await new Promise((x) => setTimeout(x, 300)); await r.fulfill({ json: [{ status: r.request().postDataJSON().p_status, updated_at: new Date().toISOString() }] }); });
  await open(p, { nombre: who, trato: "grupo", invitacion: token }, 1500); await toReply(p); const w = mobile ? 300 : 620; await take(p, sheet, w);
  await p.getByRole("button", { name: "Confirmar asistencia" }).click(); await p.waitForTimeout(1300); await take(p, sheet, w); await p.waitForTimeout(3600); await take(p, sheet, w); ok(`${sheet} se guardó una vez`, saved === 1);
  await p.unroute("**/rest/v1/rpc/get_guest_rsvp_state"); await state(p, "confirmed", who, "grupo", 2); await open(p, { nombre: who, trato: "grupo", invitacion: token }, 800); await toReply(p); await take(p, sheet, w);
  if (D === "olivo") { await p.locator('[data-t="again"]').click(); await p.waitForTimeout(3200); }
  await p.getByRole("button", { name: "No podré asistir" }).click(); await p.waitForTimeout(3600); await take(p, sheet, w); await send(sheet); await p.context().close();
}
// Confirmar por WhatsApp
if (live) {
  const p = await page([390, 744]); let left = 0; await p.context().route("https://wa.me/**", (r) => { left = Date.now(); console.log("# abre", decodeURIComponent(r.request().url()).slice(0, 160)); return r.fulfill({ contentType: "text/html", body: "<h1>WhatsApp</h1>" }); });
  await open(p, { canal: "whatsapp" }, 1500); await toReply(p); await p.locator('[data-t="yes"]').tap(); await p.waitForTimeout(500); ok("sin nombre no abre", !left && /Primero/.test(await p.locator('[data-t="status"]').innerText()));
  await p.locator('[data-t="field"]').fill("Tía Mónica"); await p.waitForTimeout(500); await take(p, "whatsapp-390"); const t0 = Date.now(); await p.locator('[data-t="yes"]').tap(); await p.waitForTimeout(900); await take(p, "whatsapp-390"); await p.waitForTimeout(700); await take(p, "whatsapp-390").catch(() => {});
  await p.waitForURL("https://wa.me/**"); ok(`WhatsApp abre después de la escena, a los ${left - t0} ms`, left - t0 > 1500);
  await p.goBack(); await calm(p); await p.waitForTimeout(3500); await toReply(p); await take(p, "whatsapp-390"); ok("al volver sigue su respuesta y no abre otra vez", p.url().includes("/dev/nombre") && (D === "olivo" || (await p.locator('[data-t="yes"]').innerText()) === "Abrir WhatsApp"));
  if (D === "olivo") { ok("el botón del final lleva el mensaje", (await p.locator('[data-t="send"]').getAttribute("href"))?.includes("wa.me")); await p.locator('[data-t="again"]').tap(); await p.waitForTimeout(3200); } else { await p.locator('[data-t="no"]').tap(); await p.waitForTimeout(400); }
  ok("se puede cambiar", (await p.locator('[data-t="yes"]').innerText()) !== "Abrir WhatsApp"); left = 0; await p.locator('[data-t="no"]').tap(); await p.waitForURL("https://wa.me/**"); await send("whatsapp-390"); await p.context().close();
  const d = await page([1440, 900], false); await d.context().route("https://wa.me/**", (r) => r.fulfill({ contentType: "text/html", body: "WhatsApp" })); await open(d, { canal: "whatsapp" }, 1500); await toReply(d); await d.locator('[data-t="field"]').fill("Tía Mónica"); const wait = d.waitForEvent("popup", { timeout: 9000 }), t1 = Date.now(); await d.locator('[data-t="yes"]').click(); const tab = await wait.catch(() => null); ok(`en computador abre otra pestaña a los ${Date.now() - t1} ms`, Boolean(tab)); await d.waitForTimeout(1200); await take(d, "whatsapp-1440", 900); await send("whatsapp-1440"); await d.context().close();
  const s = await page([390, 744], true, { reducedMotion: "reduce" }); await s.context().route("https://wa.me/**", (r) => r.fulfill({ contentType: "text/html", body: "WhatsApp" })); await open(s, { canal: "whatsapp" }, 1500); await toReply(s); await s.locator('[data-t="field"]').fill("Tía Mónica"); const w2 = s.waitForEvent("popup", { timeout: 3000 }), t2 = Date.now(); await s.locator('[data-t="yes"]').tap(); ok(`con menos movimiento abre de una, ${Date.now() - t2} ms`, Boolean(await w2.catch(() => null))); await s.waitForTimeout(500); await take(s, "quieto"); await send("quieto"); await s.context().close();
}
await b.close();
