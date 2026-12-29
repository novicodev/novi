import { createRequire } from "node:module"; import fs from "node:fs";
const req = createRequire(process.argv[2] + "/package.json"), { chromium } = req("@playwright/test"), sharp = req("sharp");
const sites = { antes: "http://localhost:3001", despues: "http://localhost:3002" }, ids = ["vino-editorial", "hilo-azul", "vitral", "jardin-de-papel", "dalia-coral", "olivo"], kb = (n) => (n / 1024).toFixed(0);
const b = await chromium.launch({ channel: "chrome" }), phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, errors = [];
async function visit(site, id, slow) {
  const c = await b.newContext(phone), p = await c.newPage(), cdp = await c.newCDPSession(p), sum = { js: 0, css: 0, otros: 0, n: 0 }, kind = {};
  p.on("pageerror", (e) => errors.push(`${site} ${id} ${e.message.slice(0, 200)}`));
  await cdp.send("Network.enable"); cdp.on("Network.responseReceived", (e) => { kind[e.requestId] = /\.js(\?|$)/.test(e.response.url) ? "js" : /\.css(\?|$)/.test(e.response.url) ? "css" : "otros"; });
  cdp.on("Network.loadingFinished", (e) => { const k = kind[e.requestId]; if (k) { sum[k] += e.encodedDataLength; if (k === "js") sum.n++; } });
  if (slow) { await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
  const t = Date.now(); await p.goto(`${sites[site]}/medir-${id}`, { waitUntil: "commit" });
  if (id !== "vino-editorial") await p.waitForSelector("[data-live],[data-sewn]", { timeout: 30000 }).catch(() => errors.push(`${site} ${id} sin escenas`)); else await p.waitForLoadState("load");
  const live = Date.now() - t; await p.waitForTimeout(slow ? 500 : 6500); return { c, p, sum, live };
}
const got = {}; for (const [site, n] of [["antes", 1], ["antes", 2], ["despues", 1], ["despues", 2]]) { const { c, p } = await visit(site, "dalia-coral"); await p.evaluate(() => { const { bottom } = document.querySelector("[data-scene=message]").getBoundingClientRect(); scrollTo({ top: scrollY + bottom - innerHeight, behavior: "instant" }); }); for (const w of [2500, 6000]) { await p.waitForTimeout(w); got[`${site}${n}-${w}`] = await sharp(await p.screenshot()).removeAlpha().raw().toBuffer(); } await c.close(); }
for (const w of [2500, 6000]) for (const [a, z] of [["antes1", "antes2"], ["despues1", "despues2"], ["antes1", "despues1"], ["antes2", "despues2"]]) { const x = got[`${a}-${w}`], y = got[`${z}-${w}`]; let d = 0; for (let k = 0; k < x.length; k += 3) if (Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2]) > 60) d++; console.log(`# DALIA ${a} contra ${z} a ${w} ms: ${(300 * d / x.length).toFixed(2)} %`); }
{ const c = await b.newContext(phone), p = await c.newPage(); await p.route(/_next\/static\/chunks/, async (r) => { const q = await r.fetch(), t = await q.text(); /invitation-releases\/olivo\/v1/.test(t) && !/mountScenes|matchMedia/.test("") ? r.abort() : r.fulfill({ response: q, body: t }); }); await p.goto(sites.despues + "/medir-olivo"); await p.waitForTimeout(3000); console.log("# SIN ANIMACION olivo:", await p.evaluate(() => ({ viva: "live" in document.querySelector("main").dataset, texto: document.querySelector("main").innerText.replace(/\s+/g, " ").slice(0, 160) }))); await c.close(); }
console.log("# errores", errors.length, errors.join(" | ").slice(0, 600)); await b.close();
