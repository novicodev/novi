// Azahar en Chrome: las respuestas, el saludo, lo que pasa si la tarjeta gráfica falla, y el formulario.
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const base = "http://localhost:3000/dev/azahar", b = await chromium.launch({ channel: "chrome" }), ok = (n, v) => console.log(`${v ? "BIEN" : "MAL"} ${n}`), errors = [];
const only = (process.env.PARTE ?? "").split(",").filter(Boolean), want = (n) => !only.length || only.includes(n);
const open = async (q, o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 744 }, isMobile: true, hasTouch: true, ...o }), p = await c.newPage(); p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text() + m.location().url)) errors.push(m.text().slice(0, 220)); }); await c.route(/wa\.me|whatsapp/, (r) => r.fulfill({ body: "<h1>WhatsApp</h1>", contentType: "text/html" })); if (o.init) await p.addInitScript(o.init); await p.goto((q === "/formulario" ? base.replace("3000", "3001") : base) + q); return p; };
const send = async (p, name, o = {}) => { const shot = (await p.screenshot({ type: "jpeg", quality: 66, scale: "css", ...o })).toString("base64"); for (let i = 0; i < shot.length; i += 8000) console.log(`IMG ${name} ${shot.slice(i, i + 8000)}`); };
const live = (p) => p.waitForSelector("[data-live]", { timeout: 9000 }).then(() => true, () => false);
const end = async (p, id = "rsvp") => { await p.evaluate((s) => { const e = document.querySelector(`[data-scene="${s}"]`), { top } = e.getBoundingClientRect(); scrollTo({ top: scrollY + top + e.dataset.rest * innerHeight, behavior: "instant" }); }, id); await p.waitForTimeout(3500); };
const vis = (p, k) => p.evaluate((key) => { const e = document.querySelector(`[data-t="${key}"]`); if (!e) return null; const s = getComputedStyle(e); return s.visibility !== "hidden" && Number(s.opacity) > 0.9; }, k);

if (want("whatsapp")) {
  const p = await open("?caso=normal"); ok("se activa", await live(p)); await p.waitForTimeout(6000); await send(p, "a1-portada"); await end(p); await send(p, "a2-antes");
  await p.locator('[data-t="yes"]').tap(); ok("sin nombre lo pide", /Primero/.test(await p.locator('[data-t="status"]').textContent()));
  await p.locator('[data-t="field"]').fill("Familia Restrepo Arango"); await p.evaluate(() => { window.open = () => null; }); await p.locator('[data-t="yes"]').tap(); await p.waitForTimeout(1300); await send(p, "a3-en-medio").catch(() => {});
  await p.waitForTimeout(2600); ok(`abre WhatsApp: ${p.url().slice(0, 60)}`, /wa\.me|whatsapp/.test(p.url())); await p.goBack(); await live(p); await p.waitForTimeout(2500); await end(p); await send(p, "a4-al-volver");
  ok("al volver muestra el final", (await vis(p, "thanks")) && (await vis(p, "send")) && !(await vis(p, "yes")));
  ok(`enviar: ${(await p.locator('[data-t="send"]').getAttribute("href"))?.slice(0, 80)}`, true);
  for (const k of ["send", "again"]) { const r = await p.locator(`[data-t="${k}"]`).boundingBox(); ok(`${k} ${JSON.stringify(r)}`, r.height >= 44); }
  await p.locator('[data-t="again"]').tap(); await p.waitForTimeout(3500); await send(p, "a5-cambiar"); ok("cambiar vuelve al formulario", (await vis(p, "yes")) && !(await vis(p, "thanks")));
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(900); await end(p); ok("y sigue abierto al subir y bajar", await vis(p, "yes"));
  await p.evaluate(() => { location.assign = () => {}; }); await p.locator('[data-t="no"]').tap(); await p.waitForTimeout(500); await send(p, "a6-no").catch(() => {}); await p.waitForTimeout(900); if (/wa\.me|whatsapp/.test(p.url())) { await p.goBack(); await live(p); await p.waitForTimeout(2500); await end(p); } await send(p, "a7-no"); ok("al decir no agradece", await vis(p, "sorry"));
}
if (want("final")) for (const [n, w, h] of [["360", 360, 584], ["390", 390, 744], ["1440", 1440, 900], ["820", 820, 1100]]) for (const [m, name] of [["corto", "Ana"], ["largo", "María Fernanda de los Ángeles Betancur"]]) {
  const p = await open("?caso=normal", { viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 900 }); await live(p); await p.evaluate((x) => sessionStorage.setItem(`novi:respuesta:${location.pathname}`, JSON.stringify({ name: x, coming: true })), name); await p.reload(); await live(p); await p.waitForTimeout(1500); await end(p); await p.waitForTimeout(1500); await send(p, `b-${n}-${m}`); await p.context().close();
}
if (want("otros")) {
  let p = await open("?caso=completo&respuesta=novi"); await live(p); await p.waitForTimeout(5500); await send(p, "c1-saludo"); await end(p); await send(p, "c2-novi");
  p = await open("?caso=normal&respuesta=ninguna"); await live(p); await p.waitForTimeout(1500); await end(p); await p.waitForTimeout(3500); await send(p, "c3-sin-confirmar");
  p = await open("?caso=normal", { javaScriptEnabled: false }); await send(p, "c4-sin-guion", { fullPage: true });
  p = await open("?caso=normal", { init: () => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...r) { return k === "webgl2" ? null : f.call(this, k, ...r); }; } }); await p.waitForTimeout(3500); ok("sin tarjeta gráfica queda la página que se lee", !(await p.$("[data-live]"))); await send(p, "c5-sin-grafica");
  p = await open("?caso=normal", { init: () => { const f = HTMLCanvasElement.prototype.getContext; window.__gl = []; HTMLCanvasElement.prototype.getContext = function (k, ...r) { const c = f.call(this, k, ...r); if (k === "webgl2" && c) window.__gl.push(c); return c; }; } }); await live(p); await p.waitForTimeout(5000);
  await p.evaluate(() => window.__gl[0].getExtension("WEBGL_lose_context").loseContext()); await p.waitForTimeout(500); await end(p, "figures"); ok(`tras perder la gráfica hay ${await p.evaluate(() => window.__gl.length)} pintores`, (await p.evaluate(() => window.__gl.length)) === 2); await send(p, "c6-tras-perderla");
  for (const [w, h] of [[844, 390], [667, 560]]) { p = await open("?caso=normal", { viewport: { width: w, height: h } }); await p.waitForTimeout(4500); await send(p, `c7-${w}`); if (await p.$("[data-live]")) { await end(p, "ceremony"); await send(p, `c7-${w}-b`); } }
  const s = await open("?caso=completo", { reducedMotion: "reduce" }); await live(s); await s.waitForTimeout(1500); await end(s, "story"); await send(s, "c8-quieto"); await s.evaluate(() => document.querySelector('[data-scene="rsvp"]').scrollIntoView({ behavior: "instant" })); await s.waitForTimeout(900); await send(s, "c9-quieto");
}
if (want("novi")) for (const [n, w, h, who] of [["390", 390, 744, "Laura y Andrés"], ["360", 360, 584, "Familia Rodríguez Hernández de la Espriella y Villamizar"], ["1440", 1440, 900, "Laura y Andrés"]]) {
  let status = "pending", saved = 0; const c = { viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 900 }, p = await open("?caso=minimo&respuesta=novi", c);
  await p.route("**/rest/v1/rpc/get_guest_rsvp_state", (r) => r.fulfill({ json: [{ guest_name: who, treatment: "grupo", cupos: 2, status }] })); await p.route("**/rest/v1/rpc/submit_guest_rsvp", (r) => { saved++; status = r.request().postDataJSON().p_status; return r.fulfill({ json: [{ status, updated_at: new Date().toISOString() }] }); });
  await p.goto(base + "?caso=normal&respuesta=novi&invitacion=" + "A".repeat(24)); await live(p); await p.waitForTimeout(1500); await end(p); await send(p, `d1-${n}`);
  await p.getByRole("button", { name: "Confirmar asistencia" }).click(); await p.waitForTimeout(6000); await send(p, `d2-${n}`); ok(`novi ${n}: se guarda una vez y celebra`, saved === 1 && await vis(p, "thanks"));
  await p.locator('[data-t="again"]').click(); await p.waitForTimeout(3500); await send(p, `d3-${n}`); await p.getByRole("button", { name: "No podré asistir" }).click(); await p.waitForTimeout(3500); await send(p, `d4-${n}`); ok(`novi ${n}: y se puede decir que no`, saved === 2 && await vis(p, "sorry")); await p.context().close();
}
if (want("formulario")) for (const [n, w, h] of [["390", 390, 844], ["1280", 1280, 900]]) {
  const p = await open("/formulario", { viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 900 }); await p.waitForTimeout(2500); await send(p, `f0-${n}`);
  for (let i = 0; i < 2 && !(await p.getByText("¿Qué figuras cuentan su historia?").count()); i++) { await p.getByRole("button", { name: /continuar|siguiente/i }).first().click(); await p.waitForTimeout(1500); }
  const q = p.getByText("¿Qué figuras cuentan su historia?").first(); ok(`formulario ${n}: aparece la pregunta`, await q.count() > 0); if (!(await q.count())) { await send(p, `f1-${n}`, { fullPage: true }); continue; }
  await q.scrollIntoViewIfNeeded(); await send(p, `f1-${n}`, { fullPage: true });
  for (const name of ["Playa", "Perro", "Café"]) { const t = p.getByRole("button", { name: new RegExp(name) }).or(p.getByRole("checkbox", { name: new RegExp(name) })).first(); await t.click(); } await p.waitForTimeout(500);
  const four = p.getByRole("button", { name: /Gato/ }).or(p.getByRole("checkbox", { name: /Gato/ })).first(); await four.click({ force: true }); await p.waitForTimeout(300);
  const phrases = await p.locator("label", { hasText: "Una frase sobre" }).allTextContents(); ok(`frases: ${phrases.join(" / ")}`, phrases.length === 3);
  const first = p.getByLabel(/Una frase sobre la playa/); await first.fill("x".repeat(60)); ok(`caben ${(await first.inputValue()).length}`, (await first.inputValue()).length === 46); await first.fill("Palomino, donde nos conocimos"); await send(p, `f2-${n}`, { fullPage: true });
  ok("sin desborde", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}
ok(`sin errores ${[...new Set(errors)].join(" | ")}`, !errors.length); await b.close();
