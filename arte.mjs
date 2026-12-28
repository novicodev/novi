import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
const css = 'aside,button[aria-label*="la canci"]{display:none!important}html{scrollbar-width:none}body{--consent-space:0px!important}';
const open = async (w, h, dpr, url) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }); const p = await c.newPage(); p.on("pageerror", (e) => console.log("# err", url, e.message.slice(0, 200))); await p.goto("http://localhost:3000" + url); await p.addStyleTag({ content: css }); await p.waitForTimeout(8000); return p; };
await Promise.all(["hilo-azul", "vitral", "jardin-de-papel", "dalia-coral", "cuento-de-hadas", "vino-editorial"].map(async (s) => {
  const a = await open(1200, 630, 1, `/dev/arte/${s}`); emit(`${s}-demo`, await a.screenshot({ type: "jpeg", quality: 85 }));
  const c = await open(1200, 630, 1, `/dev/arte/${s}?nombre=${encodeURIComponent("Mis XV")}&foto=no`); emit(`${s}-arte`, await c.screenshot({ type: "jpeg", quality: 85 }));
  // Recorrido: qué se ve al bajar.
  const r = await open(480, 600, 1, `/dev/arte/${s}`); const total = await r.evaluate(() => document.documentElement.scrollHeight); console.log(`# ${s} alto ${total} ${JSON.stringify(await r.$$eval("[data-scene]", (n) => n.map((e) => [e.dataset.scene, Math.round(e.getBoundingClientRect().top + scrollY), e.dataset.rest])))}`);
  for (let i = 0; i < 12; i++) { await r.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), i * 300); await r.waitForTimeout(900); emit(`${s}-r${String(i).padStart(2, "0")}`, await r.screenshot({ type: "jpeg", quality: 55 })); }
}));
await b.close();
