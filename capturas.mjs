import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
const ok = (n, v) => console.log(`${v ? "BIEN" : "MAL"} ${n}`);
const css = 'aside[aria-labelledby="advertising-title"]{display:none!important}:root{--consent-space:0px!important}';
const open = async (url, w, h, o = {}) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, ...o })).newPage(); p.videos = []; p.on("request", (r) => r.url().endsWith(".mp4") && p.videos.push(r.url().split("/").at(-1))); p.on("pageerror", (e) => console.log("Error", url, e.message.slice(0, 300))); await p.goto("http://localhost:3000" + url); await p.addStyleTag({ content: css }); await p.waitForTimeout(700); return p; };
const walk = (p) => p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 200)); } scrollTo(0, 0); });
for (const [w, h] of [[1440, 900], [390, 844], [768, 1000], [320, 700]]) for (const q of w === 1440 || w === 390 ? ["?evento=xv", "", "?evento=boda"] : ["?evento=xv"]) {
  const p = await open(`/invitaciones${q}`, w, h, { isMobile: w < 700, hasTouch: w < 700 });
  if (q === "?evento=xv" && w !== 390) emit(`cat-${w}-entrada`, await p.screenshot({ type: "jpeg", quality: 70 }));
  await walk(p); await p.waitForTimeout(6500); ok(`${w}${q} sin desborde`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  emit(`cat-${w}${q.replace(/\W/g, "-")}`, await p.screenshot({ type: "jpeg", quality: 55, fullPage: true }));
}
{ // Movimiento: se reproduce a la vista, una vez, y vuelve a la portada.
  const p = await open("/invitaciones?evento=xv", 390, 844, { isMobile: true, hasTouch: true }); ok(`nada se descarga antes de verlo (${p.videos})`, !p.videos.length);
  await p.locator("article video").first().scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector("article").scrollIntoView({ block: "center" })); await p.waitForTimeout(2600);
  const st = () => p.$$eval("article video", (v) => v.map((e) => [Math.round(e.currentTime * 10) / 10, e.paused, "playing" in e.dataset])); const a = await st(); ok(`se mueve la primera ${JSON.stringify(a)}`, a[0][2] && !a[0][1]); ok(`las demás esperan`, a.slice(1).every((x) => x[1]));
  emit("mov-390-a", await p.screenshot({ type: "jpeg", quality: 70 })); await p.waitForTimeout(3800); const z = await st(); ok(`termina y vuelve ${JSON.stringify(z)}`, z[0][1] && !z[0][2]); console.log("# videos", p.videos.join(" "));
  await p.evaluate(() => { const r = document.querySelector("article").parentElement; r.scrollTo({ left: r.children[1].offsetLeft - 20, behavior: "instant" }); }); await p.waitForTimeout(3000); const n = await st(); ok(`al deslizar se mueve la segunda ${JSON.stringify(n)}`, n[1][2]); emit("mov-390-b", await p.screenshot({ type: "jpeg", quality: 70 }));
  const r = await open("/invitaciones?evento=xv", 390, 844, { isMobile: true, hasTouch: true, reducedMotion: "reduce" }); await walk(r); ok(`con menos movimiento no descarga (${r.videos})`, !r.videos.length);
  await r.evaluate(() => scrollTo(0, 0));
}
for (const w of [1440, 390]) { const p = await open("/", w, 900); await p.locator("#precios").screenshot({ type: "jpeg", quality: 65 }).then((s) => emit(`precios-${w}`, s)); }
{ const p = await open("/invitaciones/hilo-azul/configurar?variant=bordado&eventType=xv", 390, 844); const t = await p.locator("main").innerText(); ok("configurar a $79.900", /79\.900/.test(t) && !/59\.900/.test(t)); for (const n of [/Añadir música/, /Añadir galería/, /Añadir gestión/]) await p.getByRole("checkbox", { name: n }).check(); ok("con los tres extras $134.600", /134\.600/.test(await p.locator("main").innerText())); await p.getByRole("button", { name: "Continuar", exact: true }).click(); await p.waitForURL("**/request?**"); await p.waitForTimeout(600); ok("solicitud a $134.600", /134\.600/.test(await p.locator("main").innerText())); }
for (const u of ["/", "/invitaciones", "/invitaciones/hilo-azul", "/invitaciones/vitral/demo", "/invitaciones/jardin-de-papel/demo", "/invitaciones/dalia-coral/demo", "/invitaciones/hilo-azul/demo", "/invitaciones/cuento-de-hadas/demo", "/invitaciones/vino-editorial/demo", "/invitaciones/rosa-ceremonial"]) {
  const t = await (await fetch("http://localhost:3000" + u)).text(), g = (n) => t.match(new RegExp(`<meta (?:property|name)="${n}" content="([^"]*)"`))?.[1]; const img = g("og:image"); const r = await fetch("http://localhost:3000" + new URL(img).pathname);
  console.log(`# ${u} | ${g("og:title")} | ${g("og:description")} | ${img} ${r.status} | ${g("twitter:card")} | ${g("og:url")}`);
}
await b.close();
