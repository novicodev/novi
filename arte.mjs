import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test"), sharp = createRequire(process.cwd() + "/package.json")("sharp");
const b = await chromium.launch({ channel: "chrome" });
const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
const css = 'aside,button[aria-label*="la canci"]{display:none!important}html{scrollbar-width:none}';
const open = async (w, h, dpr, q = "") => { const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); p.on("pageerror", (e) => console.log("Error", e.message.slice(0, 200))); await p.goto("http://localhost:3000/dev/arte/olivo" + q); await p.addStyleTag({ content: css }); await p.waitForTimeout(8000); return p; };
const p = await open(480, 600, 2);
const tops = await p.$$eval("[data-scene]", (e) => e.map((s) => [s.dataset.scene, Math.round(s.getBoundingClientRect().top + scrollY), s.offsetHeight])); console.log("# " + JSON.stringify(tops));
console.log("# " + (await p.$eval('[data-scene="cover"]', (e) => e.outerHTML.replace(/<svg.*?<\/svg>/g, "").slice(0, 1500))).replace(/\n/g, " "));
emit("poster", await sharp(await p.screenshot()).webp({ quality: 82 }).toBuffer());
for (const [n, y] of tops) for (const d of [0, 200]) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y + d); await p.waitForTimeout(1800); emit(`e-${n}-${d}`, await p.screenshot({ type: "jpeg", quality: 60, scale: "css" })); }
const t = await open(800, 1000, 1); emit("thumb", await t.screenshot({ type: "png" }));
for (const [n, q] of [["diseno", ""], ["invitacion", "?nombre=Nos%20casamos"]]) { const c = await open(1200, 630, 1, q); emit(`${n}-todo`, await c.screenshot({ type: "jpeg", quality: 90 })); }
await b.close();
