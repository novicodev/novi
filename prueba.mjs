import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const url = process.argv[2], b = await chromium.launch({ channel: "chrome" }), ok = (n, v) => console.log(`${v ? "BIEN" : "MAL"} ${n}`);
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage(), errors = [], media = [];
p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text() + m.location().url)) errors.push(m.text().slice(0, 200) + " " + m.location().url); });
p.on("request", (r) => { if (/xv-muestras/.test(r.url())) media.push(r.url().split("/").pop()); });
const send = async (name, options = {}) => { const shot = (await p.screenshot({ type: "jpeg", quality: 62, scale: "css", ...options })).toString("base64"); for (let i = 0; i < shot.length; i += 8000) console.log(`IMG ${name} ${shot.slice(i, i + 8000)}`); };
await p.goto(url); await p.waitForSelector("[data-live],[data-sewn]"); await p.addStyleTag({ content: 'aside[aria-labelledby="advertising-title"]{display:none!important}' }); await p.waitForTimeout(6000);
ok(`al abrir no se piden fotos de la galería ni la canción (${media.join()})`, media.length === 0); await send("portada");
const song = p.locator("button[aria-label*='la canción']"), audio = () => p.evaluate(() => { const a = document.querySelector("audio"); return { quieto: a.paused, t: a.currentTime, error: a.error?.message }; });
ok("la canción está quieta", (await audio()).quieto); await song.tap(); await p.waitForTimeout(1800); const playing = await audio(); ok(`suena al tocar ${JSON.stringify(playing)}`, !playing.quieto && playing.t > 0.5); ok(`dice pausar: ${await song.getAttribute("aria-label")}`, /Pausar/.test(await song.getAttribute("aria-label"))); await send("sonando");
const box = await song.boundingBox(); ok(`botón ${JSON.stringify(box)}`, box.height >= 44);
const at = async (share) => { await p.evaluate((s) => { const e = document.querySelector('[data-scene="gallery"]'), { top, bottom, height } = e.getBoundingClientRect(), r = e.dataset.rest; scrollTo({ top: scrollY + (r ? top + r * s * innerHeight : bottom - innerHeight - (1 - s) * (height - innerHeight)), behavior: "instant" }); }, share); await p.waitForTimeout(1900); };
for (const share of [0.45, 0.7, 1]) { await at(share); await send(`galeria-${share}`); }
const photo = await p.evaluateHandle(() => [...document.querySelectorAll("[data-gallery] button")].find((n) => { const r = n.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("button") === n; }) ?? null);
ok("una foto se puede tocar", Boolean(await photo.evaluate((n) => n)));
await photo.tap(); await p.waitForTimeout(700); ok("se abre el visor", await p.locator("dialog").evaluate((d) => d.open)); console.log("# contador", await p.locator("dialog p").textContent().catch(() => "")); await send("visor");
const before = await p.locator("dialog p").textContent(); await p.locator("dialog button:not([disabled])").nth(1).tap(); await p.waitForTimeout(900); ok(`pasa a otra (${before} a ${await p.locator("dialog p").textContent()})`, before !== await p.locator("dialog p").textContent());
await p.keyboard.press("Escape"); await p.waitForTimeout(300); ok("Escape lo cierra y el foco vuelve a la foto", await p.evaluate(() => !document.querySelector("dialog").open && Boolean(document.activeElement.closest("[data-gallery]"))));
ok("sigue sonando", !(await audio()).quieto);
const covered = []; for (const id of await p.$$eval("[data-scene]", (n) => n.map((e) => e.dataset.scene))) {
  await p.evaluate((scene) => { const e = document.querySelector(`[data-scene="${scene}"]`), { top, bottom } = e.getBoundingClientRect(), r = e.dataset.rest; scrollTo({ top: scrollY + (r ? top + r * innerHeight : bottom - innerHeight), behavior: "instant" }); }, id); await p.waitForTimeout(1500);
  await send(`fin-${id}`); }
await song.tap(); await p.waitForTimeout(300); ok("se detiene al tocar", (await audio()).quieto);
// Con teclado, foto por foto.
const k = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await k.goto(url); await k.waitForSelector("[data-live],[data-sewn]"); await k.waitForTimeout(5500);
const seen = []; for (let i = 0; i < 40 && seen.length < 4; i++) { await k.keyboard.press("Tab"); await k.waitForTimeout(900); const label = await k.evaluate(() => { const n = document.activeElement; if (!n.closest?.("[data-gallery]")) return ""; const r = n.getBoundingClientRect(); return `${n.getAttribute("aria-label")} ${r.top > -5 && r.bottom < innerHeight + 5 ? "visible" : "FUERA"} ${getComputedStyle(n).pointerEvents}`; }); if (label) seen.push(label); } console.log("# teclado", JSON.stringify(seen));
// Movimiento reducido y sin guion.
const s = await (await b.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } })).newPage(); await s.goto(url); await s.waitForTimeout(2500); await s.evaluate(() => document.querySelector('[data-scene="gallery"]').scrollIntoView({ behavior: "instant" })); await s.waitForTimeout(1200); const still = (await s.screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < still.length; i += 8000) console.log(`IMG quieto ${still.slice(i, i + 8000)}`);
const j = await (await b.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })).newPage(); await j.goto(url); await j.locator('[data-scene="gallery"]').scrollIntoViewIfNeeded(); await j.waitForTimeout(800); const plain = (await j.locator('[data-scene="gallery"]').screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < plain.length; i += 8000) console.log(`IMG sin-guion ${plain.slice(i, i + 8000)}`);
ok(`sin errores ${errors.join(" | ")}`, !errors.length); await b.close();
