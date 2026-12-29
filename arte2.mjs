import { createRequire } from "node:module";
import { spawn, execSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test"), sharp = createRequire(process.cwd() + "/package.json")("sharp");
execSync("command -v ffmpeg || (sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg) > /tmp/ff.log 2>&1", { shell: "/bin/bash" });
const FPS = 24, b = await chromium.launch({ channel: "chrome" });
const emit = (n, buf) => { const s = buf.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
const css = 'aside,button[aria-label*="la canci"]{display:none!important}html{scrollbar-width:none}';
// Paradas del recorrido y segundo en que se llega y se sale de cada una.
const stops = { olivo: [0, 1090, 2010] };
const speed = { olivo: 1.6 };
const T = [[0, 0.45], [1.5, 2.45], [3.6, 5]];
const at = (ys, t) => { for (let i = 0; i < 3; i++) { if (t <= T[i][1] && t >= T[i][0]) return ys[i]; if (i < 2 && t > T[i][1] && t < T[i + 1][0]) { const k = (t - T[i][1]) / (T[i + 1][0] - T[i][1]), e = k * k * (3 - 2 * k); return ys[i] + (ys[i + 1] - ys[i]) * e; } } return ys[2]; };
for (const [n, q] of [["diseno", ""], ["invitacion", "?nombre=Nos%20casamos"]]) { const c = await (await b.newContext({ viewport: { width: 930, height: 489 }, deviceScaleFactor: 1200 / 930 })).newPage(); await c.goto("http://localhost:3000/dev/arte/olivo" + q); await c.addStyleTag({ content: css }); await c.waitForTimeout(6000);
  await c.evaluate((all) => { const s = document.querySelector('[data-scene="cover"]'); for (const e of s.querySelectorAll("*")) if (!e.children.length && (/noviembre/.test(e.textContent) || (all && /Nos casamos/.test(e.textContent)))) e.style.setProperty("visibility", "hidden", "important"); }, n === "invitacion"); await c.waitForTimeout(400); emit(`${n}-olivo`, await sharp(await c.screenshot()).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 86 }).toBuffer()); }
await b.close();
