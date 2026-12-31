import { abre, emit, jpg } from "./lib.mjs"; import sharp from "sharp"; import { spawn } from "node:child_process"; import { readFileSync } from "node:fs";
const [, , que, slug, ruta] = process.argv;
if (que === "tira") { const { b, p, paso } = await abre(slug, 480, 600); for (let i = 0; i < 100; i++) await paso(40);
  const out = []; for (let k = 0; k < 24; k++) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), k * 180); for (let i = 0; i < 6; i++) await paso(40); out.push(await sharp(await p.screenshot()).resize(240).toBuffer()); }
  emit("tira", await sharp({ create: { width: 240 * 8, height: 300 * 3, channels: 3, background: "#000" } }).composite(out.map((input, i) => ({ input, left: (i % 8) * 240, top: (i / 8 | 0) * 300 }))).jpeg({ quality: 80 }).toBuffer()); await b.close(); }
if (que === "portada") { const { b, p, paso } = await abre(slug, 480, 600); for (let i = 0; i < 100; i++) await paso(40); const s = await p.screenshot();
  emit("tarjeta", await sharp(s).resize(800, 1000).webp({ quality: 84 }).toBuffer()); emit("poster", await sharp(s).webp({ quality: 84 }).toBuffer()); await b.close(); }
if (que === "clip") { const r = JSON.parse(ruta), fps = 24, { b, p, paso } = await abre(slug, 480, 600); for (let i = 0; i < 100; i++) await paso(40);
  const suave = (t) => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, en = (t) => { for (let i = 1; i < r.length; i++) if (t <= r[i][0]) { const [a, y] = r[i - 1], [c, z] = r[i]; return y + (z - y) * suave((t - a) / (c - a)); } return r.at(-1)[1]; };
  const f = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "24", "-i", "-", "-vf", "scale=600:750:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "veryslow", "-crf", "28", "-movflags", "+faststart", "-an", "clip.mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < 5 * fps; i++) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), en(i / fps)); await paso(1000 / fps | 0); if (!f.stdin.write(await p.screenshot({ type: "jpeg", quality: 95 }))) await new Promise((q) => f.stdin.once("drain", q)); }
  f.stdin.end(); await new Promise((q) => f.on("close", q)); emit("clip", readFileSync("clip.mp4")); await b.close(); }
if (que === "compartir") for (const k of ["disenos", "invitaciones"]) { const { b, p, paso } = await abre(slug, 1200, 630, k === "invitaciones"); 
  for (let i = 0; i < 100; i++) await paso(40); console.log("# viva", await p.evaluate(() => [!!document.querySelector("[data-live]"), document.querySelector("h1").getBoundingClientRect().toJSON()].map((x) => JSON.stringify(x)).join(" "))); emit(k, await sharp(await p.screenshot()).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toBuffer()); await b.close(); }
process.exit(0);
