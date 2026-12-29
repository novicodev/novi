// node ve.mjs "diseno|caso|WxH|dpr|escena+u,escena+u|nombre" : u = parte del recorrido de esa escena; "nombre" responde al final
import { chromium } from "playwright-core"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import sharp from "sharp";
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };
http.createServer((q, r) => { const f = path.join("web", decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f)); }).listen(8080);
const [d, caso, tam, dpr, puntos, nombre, quieto] = process.argv[2].split("|"), [w, h] = tam.split("x").map(Number);
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dpr, isMobile: w < 700, hasTouch: w < 700, reducedMotion: quieto ? "reduce" : "no-preference" })).newPage();
p.on("pageerror", (e) => console.log("Error", e.message.slice(0, 400), e.stack?.split("\n")[1])); p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log("# consola", m.text().slice(0, 500)));
const emit = async (n, buf) => { const s = (await sharp(buf).resize({ width: Math.min(900, w * 2) , withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer()).toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
await p.goto("http://localhost:8080/#" + d); if (caso !== "normal") { await p.evaluate((c) => { const s = document.getElementById("caso"); s.value = c; s.dispatchEvent(new Event("change")); }, caso); }
await p.waitForTimeout(500);
const ve = async (id, u) => { await p.evaluate(([id, u]) => { const s = document.querySelector(`[data-scene="${id}"]`); if (!s) return; const t = s.getBoundingClientRect().top + scrollY; scrollTo({ top: t + (s.offsetHeight - innerHeight) * u, behavior: "instant" }); }, [id, u]); };
let i = 0; for (const x of puntos.split(",")) { const [id, u = "1"] = x.split("+"); await ve(id, +u); await p.waitForTimeout(i ? 3000 : +(process.env.ABRE ?? (quieto ? 3000 : 9000))); await emit(`${String(i++).padStart(2, "0")}-${id}-${u}`, await p.screenshot()); }
if (nombre) { await ve("rsvp", 1); await p.waitForTimeout(2500); await p.fill('[data-t="field"]', nombre.replace("no:", "")); await p.click(nombre.startsWith("no:") ? '[data-t="no"]' : '[data-t="yes"]'); await p.waitForTimeout(6000); await emit("zz-responde", await p.screenshot()); }
const ms = await p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { scrollBy(0, n % 40 < 20 ? 9 : -9); if (++n < 40) requestAnimationFrame(f); else r((performance.now() - t0) / 40); }; f(); })); console.log("# ms por cuadro", Math.round(ms), "desborde", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await b.close(); process.exit(0);
