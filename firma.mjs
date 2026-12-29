import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const slug = process.argv[2], base = "http://localhost:3000", b = await chromium.launch({ channel: "chrome" }), shots = [];
const scenic = ["hilo-azul", "vitral", "jardin-de-papel", "dalia-coral", "olivo"].includes(slug), TOKEN = "prueba-prueba-prueba-prueba";
const say = (ok, text) => console.log(`${ok ? "BIEN" : "MAL"} ${text}`);
const send = (name, buffer) => { const s = buffer.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${name} ${s.slice(i, i + 8000)}`); };
const P = { 360: [360, 640, 56], 390: [390, 844, 100], 430: [430, 932, 100], tableta: [820, 1180, 0], computador: [1440, 900, 0] };
const inspect = () => {
  const link = document.querySelector("[data-signature]"); if (!link) return { falta: true };
  const s = link.getBoundingClientRect(), words = link.firstElementChild.getBoundingClientRect(), problems = [], cs = getComputedStyle(link);
  const hit = (a, z) => Math.min(a.right, z.right) - Math.max(a.left, z.left) > 1 && Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top) > 2;
  if (document.querySelectorAll("[data-signature]").length !== 1) problems.push("hay más de una");
  if (s.height < 44) problems.push(`mide ${s.height}`);
  if (words.bottom > innerHeight + 1 || words.top < 0) problems.push(`queda fuera de la pantalla ${words.top}-${words.bottom} de ${innerHeight}`);
  if (Math.abs((words.left + words.right) / 2 - document.documentElement.clientWidth / 2) > 3) problems.push(`no está centrada ${words.left}-${words.right}`);
  const at = document.elementFromPoint((words.left + words.right) / 2, (words.top + words.bottom) / 2);
  if (!link.contains(at)) problems.push(`la tapa ${at?.tagName}.${at?.className}`);
  const visible = (n) => { for (let p = n; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === "hidden" || c.display === "none" || +c.opacity < 0.3) return false; } return true; };
  for (const n of document.querySelectorAll("main h1, main h2, main h3, main p, main a, main button, main input, main small, main span, main strong, main time")) {
    if (link.contains(n) || n.contains(link) || n.closest("noscript,[aria-hidden=true]") || !visible(n)) continue;
    const box = n.matches("a,button,input"); let rects = [n.getBoundingClientRect()];
    if (!box) { if (![...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue; const r = document.createRange(); r.selectNodeContents(n); rects = [...r.getClientRects()]; }
    if (rects.some((r) => r.width > 1 && hit(r, words))) problems.push(`choca con "${(n.textContent || n.placeholder || n.getAttribute("aria-label") || n.tagName).trim().slice(0, 40)}"`);
    if (box && rects.some((r) => r.width > 1 && hit(r, s))) problems.push(`su zona de toque pisa "${(n.textContent || n.placeholder || n.getAttribute("aria-label")).trim().slice(0, 40)}"`);
  }
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) problems.push("la página se mueve hacia los lados");
  return { problems, datos: `${cs.fontFamily.slice(0, 40)} ${cs.fontSize} ${cs.color} toque ${Math.round(s.width)}x${Math.round(s.height)} a ${Math.round(innerHeight - words.bottom)} del borde` };
};
async function one(name, screen, query = "", { reply, still, plain, missing, url = `/dev/firma/${slug}`, scale = 1 } = {}) {
  const [width, height, bar] = P[screen], c = await b.newContext({ viewport: { width, height }, isMobile: width < 800, hasTouch: width < 900, deviceScaleFactor: scale, reducedMotion: still ? "reduce" : "no-preference", javaScriptEnabled: !plain }), p = await c.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/favicon|foto/.test(m.text() + m.location().url)) errors.push(m.text().slice(0, 160) + " " + m.location().url.slice(0, 80)); });
  await c.route(/wa\.me|api\.whatsapp/, (r) => r.fulfill({ body: "" }));
  await c.route(/rest\/v1\/rpc/, (r) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify([{ guest_name: "Familia Gómez Restrepo", treatment: null, cupos: 4, status: "pending" }]) }));
  await p.goto(base + url + query); 
  if (!plain) {
    await p.addStyleTag({ content: 'aside[aria-labelledby="advertising-title"]{display:none!important}' });
    if (scenic) await p.waitForSelector("[data-live],[data-sewn]", { timeout: 8000 }).catch(() => say(false, `${name}: no se activó`));
    if (bar) { await (await c.newCDPSession(p)).send("Emulation.setSmallViewportHeightDifferenceOverride", { difference: bar }).catch(() => {}); for (const w of [width - 1, width]) { await p.setViewportSize({ width: w, height }); await p.waitForTimeout(400); } }
    await p.waitForTimeout(scenic && !still ? 4500 : 1200);
    for (let i = 0; i < 3; i++) { await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await p.waitForTimeout(900); }
    if (url.includes("/demo")) await p.evaluate(() => document.querySelector("[data-signature]").scrollIntoView({ block: "center", behavior: "instant" }));
    await p.waitForTimeout(1600);
    if (reply) { await p.fill("main input", "Familia Gómez"); await p.locator('main [data-t="yes"], main a[href*="wa.me"]').first().click(); await p.waitForTimeout(4500); await p.bringToFront(); await p.waitForTimeout(600); }
  }
  const r = plain ? { problems: [], datos: (await p.locator("[data-signature]").count()) + " firma" } : await p.evaluate(inspect);
  if (plain) await p.locator("[data-signature]").scrollIntoViewIfNeeded();
  if (missing) say(r.falta, `${name}: sin firma cuando no la lleva`); else say(!r.falta && !r.problems.length, `${name}: ${r.falta ? "NO ESTÁ" : r.problems.join("; ") || r.datos}`);
  if (errors.length) say(false, `${name}: errores ${[...new Set(errors)].join(" | ")}`);
  const shot = await p.screenshot({ type: "jpeg", quality: 72 }); shots.push({ name, shot, width }); if (scale > 1) send(name, shot);
  await c.close();
}
await one("390", "390", "?caso=normal", { scale: 2 }); await one("360", "360", "?caso=normal"); await one("430", "430", "?caso=normal"); await one("tableta", "tableta", "?caso=normal"); await one("computador", "computador", "?caso=normal", { scale: 1.01 }); if (slug === "dalia-coral") await one("novi-360-sinfirma", "360", `?caso=normal&canal=novi&firma=0&invitacion=${TOKEN}`, { missing: true });
await one("largo-360", "360", "?caso=largo"); await one("largo-390", "390", "?caso=largo"); await one("completo-390", "390", "?caso=completo"); await one("minimo-390", "390", "?caso=minimo");
await one("novi-360", "360", `?caso=normal&canal=novi&invitacion=${TOKEN}`); await one("novi-390", "390", `?caso=normal&canal=novi&invitacion=${TOKEN}`); await one("novi-pc", "computador", `?caso=normal&canal=novi&invitacion=${TOKEN}`);
if (scenic) await one("responde-390", "390", "?caso=normal", { reply: true });
await one("quieto-390", "390", "?caso=normal", { still: true }); await one("singuion-390", "390", "?caso=normal", { plain: true }); await one("sinfirma-390", "390", "?caso=normal&firma=0", { missing: true });
if (!["rosa-ceremonial", "xv-romantico"].includes(slug)) {
  await one("demo-390", "390", "", { url: `/invitaciones/${slug}/demo` });
  // Lo que se abre al tocarla: en la demo sin marca, en la vendida con ella, y sin decir de dónde viene.
  for (const [url, want] of [[`/invitaciones/${slug}/demo`, ""], [`/dev/firma/${slug}?invitacion=${TOKEN}`, `?utm_source=invitacion&utm_medium=firma&utm_content=${slug}`]]) {
    const c = await b.newContext({ viewport: { width: 1280, height: 860 } }), p = await c.newPage(); await p.goto(base + url); await p.waitForTimeout(3500); await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await p.waitForTimeout(1200);
    if (want === "") await p.evaluate(() => document.querySelector("[data-signature]").scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(800);
    const [q] = await Promise.all([c.waitForEvent("page", { timeout: 8000 }), p.locator("[data-signature]").click({ timeout: 6000 })]).catch((e) => [null, e]); if (!q) { say(false, `clic en ${url} no abrió nada`); continue; }
    await q.waitForLoadState(); const u = new URL(q.url()); say(u.pathname === "/invitaciones" && u.search === want && (await q.evaluate(() => document.referrer)) === "", `clic en ${url.split("?")[0]} abre ${u.pathname}${u.search}, referencia "${await q.evaluate(() => document.referrer)}"`); await c.close();
  }
}
const sheet = await b.newPage(); await sheet.setViewportSize({ width: 1500, height: 600 });
await sheet.setContent(`<body style="margin:0;padding:8px;display:flex;flex-wrap:wrap;gap:10px;background:#fff;font:13px system-ui">${shots.map(({ name, shot, width }) => `<div><b>${name}</b><br><img style="width:${width > 1000 ? 460 : width > 600 ? 300 : 230}px" src="data:image/jpeg;base64,${shot.toString("base64")}"></div>`).join("")}`);
await sheet.waitForTimeout(400); send("hoja", await sheet.screenshot({ type: "jpeg", quality: 72, fullPage: true }));
await b.close();
