import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const tarea = process.argv[2], base = "http://localhost:3000", b = await chromium.launch({ channel: "chrome" }), say = (ok, t) => console.log(`# ${ok ? "BIEN" : "MAL"} ${t}`);
const send = (name, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${name} ${s.slice(i, i + 8000)}`); };
const P = { 360: [360, 640, 56], 390: [390, 844, 100], tableta: [820, 1180, 0], pc: [1440, 900, 0], ancha: [1920, 1080, 0] };
async function open(url, screen, { still, scale = 1, plain } = {}) {
  const [width, height, bar] = P[screen], c = await b.newContext({ viewport: { width, height }, isMobile: width < 800, hasTouch: width < 900, deviceScaleFactor: scale, reducedMotion: still ? "reduce" : "no-preference", javaScriptEnabled: !plain }), p = await c.newPage(); p.kb = {}; p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.location().url)) p.errs.push(m.text().slice(0, 200) + " " + m.location().url.slice(-80)); });
  p.on("response", async (r) => { const u = r.url().split("/").pop().split("?")[0]; if (/^(image|font)/.test(r.headers()["content-type"] ?? "")) p.kb[u] = (await r.body().catch(() => "")).length; });
  await c.route(/wa\.me|google|goo\.gl/, (r) => r.fulfill({ body: "afuera", contentType: "text/html" }));
  await c.route(/rest\/v1\/rpc/, (r) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify([{ guest_name: "Familia Gómez Restrepo", treatment: null, cupos: 4, status: "pending" }]) }));
  await p.goto(base + url); if (plain) return p;
  await p.waitForSelector("[data-live]", { timeout: 8000 }).catch(() => say(false, url + " no se activó"));
  if (bar) { await (await c.newCDPSession(p)).send("Emulation.setSmallViewportHeightDifferenceOverride", { difference: bar }).catch(() => {}); for (const w of [width - 1, width]) { await p.setViewportSize({ width: w, height }); await p.waitForTimeout(400); } }
  await p.waitForTimeout(5000); return p;
}
const jump = (p, id, more) => p.evaluate(([scene, m]) => { const e = document.querySelector(`[data-scene="${scene}"]`), { top } = e.getBoundingClientRect(); scrollTo({ top: scrollY + top + (Number(e.dataset.rest ?? 0) + m) * innerHeight, behavior: "instant" }); }, [id, more]);
const to = async (p, id, more = 0, wait = 1500) => { await jump(p, id, more); await p.waitForTimeout(350); await jump(p, id, more); await p.waitForTimeout(wait); };
process.on("unhandledRejection", (e) => { console.log("# MAL se detuvo: " + String(e.message).slice(0, 400).replace(/\n/g, " ")); process.exit(0); });
const shot = async (p, name) => send(name, await p.screenshot({ type: "jpeg", quality: 72 }));
const end = async (p, name) => { say(!p.errs.length, `${name} errores ${[...new Set(p.errs)].join(" | ").slice(0, 900)}`); await p.context().close(); };
const D = "/dev/hasta-la-medianoche", N = "/dev/novi-prueba", T = "&invitacion=prueba-prueba-prueba-prueba";
if (tarea === "usar") {
  const p = await open(D + "?caso=completo", "390", { scale: 2 }), pops = []; p.context().on("page", (q) => pops.push(q));
  console.log("# peso", Object.values(p.kb).reduce((a, v) => a + v, 0), JSON.stringify(p.kb)); await shot(p, "a-portada");
  for (const id of ["transport", "ceremony", "reception"]) { await to(p, id); const l = p.locator(`[data-scene="${id}"] a[data-t=link]`), x = await l.boundingBox(); say(x.height >= 44, `${id} ${JSON.stringify(x)}`); await l.tap(); await p.waitForTimeout(600); say(pops.length, `${id} abre ${pops.at(-1)?.url()}`); await p.bringToFront(); await shot(p, "b-" + id); }
  await to(p, "gallery"); await p.locator("[data-gallery] button").first().tap({ force: true }); await p.waitForTimeout(800); say(await p.locator("dialog").evaluate((d) => d.open).catch(() => false), "visor"); await shot(p, "c-visor"); await p.keyboard.press("Escape");
  await to(p, "cover", -4); const m = p.locator("button[aria-label*='canción']").first(); await shot(p, "d-musica"); await m.tap(); await p.waitForTimeout(1500); await shot(p, "e-suena");
  await to(p, "rsvp"); await p.locator("[data-t=field]").fill(""); await p.locator("[data-t=yes]").tap(); await p.waitForTimeout(500); await shot(p, "f-sin-nombre"); await p.locator("[data-t=field]").fill("Tía Mónica"); const n = pops.length; await p.locator("[data-t=yes]").tap(); await p.waitForTimeout(900); say(pops.length > n, `WhatsApp ${pops.at(-1)?.url()}`); await p.bringToFront(); await p.waitForTimeout(600); await shot(p, "g-si"); await p.waitForTimeout(3500); await p.locator("[data-t=no]").tap(); await p.waitForTimeout(800); await p.bringToFront(); await p.waitForTimeout(1800); await shot(p, "h-no"); await end(p, "usar");
}
if (tarea === "novi") for (const s of ["360", "390", "tableta", "pc"]) { const p = await open(`${N}?canal=novi${T}`, s); await to(p, "rsvp"); await shot(p, "novi-" + s); const o = await p.evaluate(() => { const e = document.querySelector("[data-t=novi]"); return [e.scrollHeight, e.clientHeight]; }); say(o[0] <= o[1] + 1, `novi ${s} alto ${o}`); await end(p, "novi " + s); }
if (tarea === "casos") {
  let p = await open(N + "?caso=normal", "390"); await to(p, "message", -0.6); await shot(p, "sin-foto-1"); await to(p, "cover"); await shot(p, "sin-foto-0"); await to(p, "message"); await shot(p, "sin-foto-2"); await end(p, "sin foto");
  p = await open(N + "?caso=normal&foto=/invitation-releases/xv-muestras/v1/lago.webp", "390"); await to(p, "cover"); await shot(p, "foto-horizontal"); await end(p, "foto horizontal");
  p = await open(N + "?caso=normal&dia=1", "390"); for (const id of ["cover", "date", "ceremony", "reception"]) { await to(p, id); await shot(p, "dia-" + id); } await end(p, "de día");
  p = await open(D + "?caso=normal", "390", { still: true }); send("quieto", await p.screenshot({ type: "jpeg", quality: 55, fullPage: true })); await end(p, "quieto");
  p = await open(D + "?caso=normal", "390", { plain: true }); send("sin-guion", await p.screenshot({ type: "jpeg", quality: 55, fullPage: true })); await p.context().close();
}
if (tarea.startsWith("pantalla")) { const [, s, caso = "completo"] = tarea.split(":"), p = await open(`${D}?caso=${caso}`, s); const ids = await p.$$eval("[data-scene]", (n) => n.map((e) => e.dataset.scene)); console.log("# peso", Object.values(p.kb).reduce((a, v) => a + v, 0)); for (const [i, id] of ids.entries()) { await to(p, id); await shot(p, `${String(i).padStart(2, "0")}-${id}`); if (i) { await to(p, id, 0.6, 500); await shot(p, `${String(i).padStart(2, "0")}-${id}-paso`); } } await end(p, tarea); }
if (tarea.startsWith("girar")) { const slug = tarea.split(":")[1] ?? "hasta-la-medianoche", p = await open(`/dev/${slug}?caso=completo`, "390"); await to(p, "reception"); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(2500); const info = () => p.evaluate(() => { const m = document.querySelector("main").getBoundingClientRect(); return JSON.stringify({ y: scrollY, doc: document.documentElement.scrollHeight, main: m.height, ih: innerHeight, sec: [...document.querySelectorAll("[data-scene]")].map((e) => [e.dataset.scene, Math.round(e.getBoundingClientRect().height), e.style.cssText.slice(0, 60), Math.round(e.firstElementChild.getBoundingClientRect().height)]) }); }); console.log("# " + await info()); await shot(p, "1-acostado"); for (const id of ["cover", "date", "countdown", "transport", "reception", "gallery", "dress", "gifts", "rsvp"]) { await to(p, id); await shot(p, "2-" + id); } await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(2000); await shot(p, "3-de-pie"); await end(p, "girar"); }


if (tarea.startsWith("ritmo")) {
  const slug = tarea.split(":")[1], c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage(); await p.goto(`${base}/dev/${slug}?caso=completo`, { waitUntil: "load" }); await p.waitForSelector("[data-live]"); await p.waitForTimeout(4000);
  const d = await c.newCDPSession(p); await d.send("Performance.enable"); const cost = async () => Object.fromEntries((await d.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
  for (const rate of [1, 4]) { await d.send("Emulation.setCPUThrottlingRate", { rate }); const out = [];
    for (const id of await p.$$eval("[data-scene]", (n) => n.map((e) => e.dataset.scene))) { const a = await cost(), f = await p.evaluate(async (scene) => { const { top, height } = document.querySelector(`[data-scene="${scene}"]`).getBoundingClientRect(), from = scrollY + top - innerHeight * 0.7, times = []; scrollTo({ top: from, behavior: "instant" }); await new Promise((r) => setTimeout(r, 400)); for (let i = 1, last = performance.now(); i <= 40; i++) { scrollTo({ top: from + (height * i) / 40, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - last); last = now; } return times.sort((x, y) => x - y)[36]; }, id), z = await cost(); out.push(`${id} ${Math.round(f)}ms js${Math.round((z.ScriptDuration - a.ScriptDuration) * 1000 / 40)} tarea${Math.round((z.TaskDuration - a.TaskDuration) * 1000 / 40)}`); }
    console.log(`# x${rate} ${out.join(" · ")}`); }
  await c.close();
}
if (tarea.startsWith("perfil")) {
  const how = tarea.split(":")[1], c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.addInitScript((how) => {
    const P = CanvasRenderingContext2D.prototype, T = (window.__T = {}), maps = new WeakMap(), decode = HTMLImageElement.prototype.decode;
    if (how === "bitmap") HTMLImageElement.prototype.decode = async function () { await decode.call(this); if (/hasta-la/.test(this.src) && !/foto/.test(this.src)) maps.set(this, await createImageBitmap(this)); };
    const add = (k, t) => { const e = (T[k] ??= [0, 0]); e[0] += t; e[1]++; };
    for (const m of ["drawImage", "fillRect", "fill", "createRadialGradient", "createLinearGradient", "putImageData", "getImageData", "createImageData", "clearRect"]) { const old = P[m]; P[m] = function (...a) { const t = performance.now(); if (m === "drawImage" && maps.has(a[0])) { const g = maps.get(a[0]); a[0] = g; } const o = old.apply(this, a); let k = m; if (m === "drawImage") k = a[0] instanceof HTMLImageElement ? a[0].src.split("/").pop() : a[0].constructor.name + (a[0].width > 100 ? a[0].width : "small"); add(k, performance.now() - t); return o; }; }
  }, how);
  await p.goto(`${base}/dev/hasta-la-medianoche?caso=completo`, { waitUntil: "load" }); await p.waitForSelector("[data-live]"); await p.waitForTimeout(4000);
  for (const id of ["cover", "transport", "ceremony", "reception", "gallery", "rsvp"]) { const o = await p.evaluate(async (scene) => { for (const k in window.__T) delete window.__T[k]; const { top, height } = document.querySelector(`[data-scene="${scene}"]`).getBoundingClientRect(), from = scrollY + top, times = []; for (let i = 1, last = performance.now(); i <= 40; i++) { scrollTo({ top: from + (height * i) / 40, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - last); last = now; } times.sort((x, y) => x - y); return `${Math.round(times[20])}/${Math.round(times[36])}ms ` + Object.entries(window.__T).sort((x, y) => y[1][0] - x[1][0]).slice(0, 9).map(([k, [t, n]]) => `${k} ${(t / 40).toFixed(1)}(${Math.round(n / 40)})`).join(" · "); }, id); console.log(`# ${id} ${o}`); }
  await c.close();
}
await b.close();
