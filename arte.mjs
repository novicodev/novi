import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
const css = 'aside,button[aria-label*="la canci"]{display:none!important}html{scrollbar-width:none}body{--consent-space:0px!important}';
const open = async (w, h, dpr, url) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }); const p = await c.newPage(); p.on("pageerror", (e) => console.log("# err", url, e.message.slice(0, 200))); await p.goto("http://localhost:3000" + url); await p.addStyleTag({ content: css }); await p.waitForTimeout(8000); return p; };
const N = encodeURIComponent;
const quita = 'p[data-t="date"],p[data-t="event"],p[data-t="hint"],p[data-t="xv"],p[data-t="scroll"]{visibility:hidden!important}';
await Promise.all([["hilo-azul", "Mis XV"], ["vitral", "Mis XV"], ["jardin-de-papel", "Mis quince"], ["dalia-coral", "Mis XV"], ["cuento-de-hadas", "Mis XV"], ["vino-editorial", "Mis XV"]].map(async ([s, n]) => {
  const c = await open(1200, 630, 1, `/dev/arte/${s}?nombre=${N(n)}&foto=no`); console.log(`# ${s} ` + (await c.evaluate(() => [...document.querySelectorAll('[data-scene="cover"] *, main > section:first-of-type *, header *')].filter((e) => !e.children.length && e.textContent.trim()).map((e) => `${e.tagName}.${e.className}[${e.dataset.t ?? ""}]=${e.textContent.trim()}`).join(" | "))).slice(0, 560));
}));
await b.close();
