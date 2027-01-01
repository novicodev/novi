import { chromium } from "@playwright/test"; import sharp from "sharp"; import { readFileSync } from "node:fs";
export const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
export const jpg = (buf, w, q = 80) => sharp(buf).resize({ width: w }).jpeg({ quality: q }).toBuffer();
export async function abre(d, W = 390, H = 650, propia = false, real = false) {
  const b = await chromium.launch({ channel: "chrome" });
  const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: W > 1300 ? 1 : 2, isMobile: W < 900, hasTouch: W < 900 })).newPage();
  p.on("pageerror", (e) => console.log("Error", e.message));
  if (!real) await p.clock.install();
  if (propia) await p.route(/\/demo$/, async (r) => { const q = await r.fetch(); let h = await q.text(); h = h.replace(/<h1>Renata<\/h1>/, "<h1>Mis XV</h1>"); await r.fulfill({ response: q, body: h }); });
  if (propia) await p.addInitScript(() => { new MutationObserver(() => { const h = document.querySelector("h1"); if (h && h.textContent !== "Mis XV") h.textContent = "Mis XV"; for (const k of ["kicker", "date"]) document.querySelector(`[data-scene=cover] [data-t=${k}]`)?.style.setProperty("display", "none", "important"); }).observe(document, { childList: true, subtree: true }); });
  await p.goto(`http://localhost:3000/invitaciones/${d}/demo`, { waitUntil: "load" });
  await p.addStyleTag({ content: `aside[aria-label="Información de la demo"],aside[aria-labelledby=advertising-title],[class*="returnBar"],a[class*="choose"],[class*="usic"]{display:none!important}[class*="withChoice"]{--action-space:0px!important;--action-lift:0px!important}::-webkit-scrollbar{display:none}` });
  await p.evaluate(() => document.fonts.ready); await new Promise((r) => setTimeout(r, 1500));
  // Tiempo propio: cada paso adelanta el reloj y las animaciones de CSS.
  const paso = async (ms) => { await p.clock.runFor(ms); await p.evaluate((ms) => { for (const a of document.getAnimations()) { if (a.playState === "finished") continue; if (a.__t === undefined) { a.__t = Number(a.currentTime) || 0; a.pause(); } a.__t += ms; const f = a.effect?.getComputedTiming?.().endTime; if (Number.isFinite(f) && a.__t >= f) { try { a.finish(); } catch {} } else a.currentTime = a.__t; } }, ms); };
  if (!real) await p.clock.pauseAt(new Date(Date.now() + 60000));
  return { b, p, paso };
}
