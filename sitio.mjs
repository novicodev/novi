import { chromium } from "@playwright/test"; import { emit } from "./lib.mjs"; import sharp from "sharp";
const b = await chromium.launch({ channel: "chrome" }), U = "https://invitanovi.com";
await Promise.all([["390", 390, 844], ["1440", 1440, 900]].map(async ([n, width, height]) => { const p = await (await b.newContext({ viewport: { width, height }, isMobile: width < 800, hasTouch: width < 800, deviceScaleFactor: 1, locale: "es-CO" })).newPage(), e = [];
  p.on("pageerror", (x) => e.push("pagina " + x.message.slice(0, 200))); p.on("console", (m) => m.type() === "error" && e.push("consola " + m.text().slice(0, 200))); p.on("response", (r) => r.status() >= 400 && e.push(r.status() + " " + r.url()));
  await p.goto(U + "/invitaciones/azahar/demo"); await p.addStyleTag({ content: "[aria-labelledby=advertising-title]{display:none!important}" }); await p.waitForTimeout(12000);
  console.log(`# ${n} viva ${await p.evaluate(() => !!document.querySelector("[data-live]"))} webgl2 ${await p.evaluate(() => !!document.createElement("canvas").getContext("webgl2"))}`); const out = [];
  for (const id of await p.$$eval("[data-scene]", (x) => x.map((s) => s.dataset.scene))) { await p.evaluate((id) => { const s = document.querySelector(`[data-scene="${id}"]`); scrollTo({ top: id === "cover" ? 0 : scrollY + s.getBoundingClientRect().top + Number(s.dataset.rest ?? 0) * innerHeight, behavior: "instant" }); }, id); await p.waitForTimeout(3200); out.push(await sharp(await p.screenshot({ timeout: 90000 })).resize({ height: 600 }).toBuffer()); }
  const w = Math.round(600 * width / height); emit("sitio-" + n, await sharp({ create: { width: w * 6, height: 1200, channels: 3, background: "#a33" } }).composite(out.map((input, i) => ({ input, left: (i % 6) * w, top: (i / 6 | 0) * 600 }))).jpeg({ quality: 78 }).toBuffer());
  console.log(`# ${n} errores ${[...new Set(e)].join(" | ") || "ninguno"}`); }));
process.exit(0);
