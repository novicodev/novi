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
await Promise.all(Object.entries(stops).map(async ([s, ys]) => { try {
  const url = `http://localhost:3000/dev/arte/${s}?clip=1`;
  const p = await (await b.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 1.25 })).newPage();
  await p.clock.install({ time: new Date("2026-12-28T10:00:00-05:00") }); await p.goto(url); await p.addStyleTag({ content: css });
  for (let i = 0; i < 10; i++) { await p.clock.runFor(700); await p.waitForTimeout(250); }
  await p.clock.pauseAt(new Date("2026-12-28T10:01:00-05:00"));
  const out = `/tmp/${s}.mp4`, ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "veryslow", "-crf", "27", "-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-color_range", "tv", "-movflags", "+faststart", "-an", out], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = 0; f < 5 * FPS; f++) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), at(ys, f / FPS)); await p.clock.runFor(1000 / FPS * speed[s]); const shot = await p.screenshot({ type: "jpeg", quality: 95 }); if (!ff.stdin.write(shot)) await new Promise((r) => ff.stdin.once("drain", r)); }
  ff.stdin.end(); await new Promise((r) => ff.on("close", r)); console.log(`# ${s} ${statSync(out).size}`); emit(`${s}-clip`, readFileSync(out)); execSync(`ffmpeg -y -loglevel error -i ${out} -vf "fps=2,scale=300:-1,tile=5x2" -frames:v 1 /tmp/hoja.png`); emit("hoja", readFileSync("/tmp/hoja.png"));
} catch (e) { console.log("Error", s, e.message.slice(0, 400)); } }));
for (const [n, q] of [["diseno", ""], ["invitacion", "?nombre=Nos%20casamos"]]) { const c = await (await b.newContext({ viewport: { width: 800, height: 420 }, deviceScaleFactor: 1.5 })).newPage(); await c.goto("http://localhost:3000/dev/arte/olivo" + q); await c.addStyleTag({ content: css }); await c.waitForTimeout(6000);
  await c.evaluate((all) => { const s = document.querySelector('[data-scene="cover"]'); for (const e of s.querySelectorAll("*")) if (!e.children.length && (/noviembre/.test(e.textContent) || (all && /Nos casamos/.test(e.textContent)))) e.style.setProperty("visibility", "hidden", "important"); }, n === "invitacion"); await c.waitForTimeout(400); emit(`${n}-olivo`, await c.screenshot({ type: "jpeg", quality: 86 })); }
await b.close();
