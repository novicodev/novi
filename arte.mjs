import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
const css = 'aside,button[aria-label*="la canci"]{display:none!important}html{scrollbar-width:none}body{--consent-space:0px!important}';
const open = async (w, h, dpr, url) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }); const p = await c.newPage(); p.on("pageerror", (e) => console.log("# err", url, e.message.slice(0, 200))); await p.goto("http://localhost:3000" + url); await p.addStyleTag({ content: css }); await p.waitForTimeout(8000); return p; };
const jpg = async (p) => p.screenshot({ type: "jpeg", quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630 } });
const solo = (p, keep) => p.evaluate((keep) => { for (const e of document.querySelectorAll('[data-scene="cover"] p, main > section:first-of-type p, main > section:first-of-type a, header p, header a, header span')) if (!keep || /Desliza|Entrar/.test(e.textContent)) e.style.setProperty("visibility", "hidden", "important"); }, keep);
await Promise.all([["hilo-azul", "Mis XV"], ["vitral", "Mis XV"], ["jardin-de-papel", "Mis quince"], ["dalia-coral", "Mis XV"], ["cuento-de-hadas", "Mis XV"], ["vino-editorial", "Mis XV"]].map(async ([s, n], i) => {
  const c = await open(1200, 630, 1, `/dev/arte/${s}?nombre=${encodeURIComponent(n)}&foto=no`); await solo(c, false); await c.waitForTimeout(300); emit(`invitacion-${s}`, await jpg(c));
  if (i < 4) { const d = await open(1200, 630, 1, `/dev/arte/${s}`); await solo(d, true); await d.waitForTimeout(300); emit(`diseno-${s}`, await jpg(d)); }
}));
for (const id of ["jardin-encantado", "vino-editorial", "cielo-de-ensueno", "tierra-editorial", "rosa-ceremonial", "xv-romantico", "ritual-dorado", "cielo-floral", "luz-de-gracia", "cuento-de-hadas", "generica"]) {
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 } })).newPage(); await p.goto(`http://localhost:3000/dev/tarjeta/${id}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); emit(id === "generica" ? "invitacion-novi" : `diseno-${id}`, await jpg(p)); await p.close();
}
await b.close();
