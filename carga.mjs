import { chromium } from "@playwright/test"; import { emit } from "./lib.mjs";
const slug = process.argv[2], b = await chromium.launch({ channel: "chrome" });
for (const [n, W, H, net] of [["390", 390, 844, null], ["1440", 1440, 900, null], ["390-4G", 390, 844, { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8 * 5, uploadThroughput: 1e5 }]]) for (const d of [slug, "dalia-coral"]) {
  const c = await b.newContext({ viewport: { width: W, height: H }, isMobile: W < 800, hasTouch: W < 800, deviceScaleFactor: W < 800 ? 2 : 1 }), p = await c.newPage(); let t0 = Date.now(); const got = [];
  if (net) { const s = await c.newCDPSession(p); await s.send("Network.enable"); await s.send("Network.emulateNetworkConditions", net); }
  p.on("requestfinished", (r) => { if (/invitation-releases|\.js/.test(r.url())) got.push([Date.now() - t0, r.url().split("/").pop().slice(0, 26)]); });
  await p.goto(`http://localhost:3000/invitaciones/${d}/demo`, { waitUntil: "commit" }); t0 = Date.now(); let ver = 0;
  for (let i = 0; i < 30 && !ver; i++) { await p.waitForTimeout(300); const v = await p.evaluate(() => { const h = document.querySelector("h1"); if (!h || !document.querySelector("[data-live]")) return 0; const s = getComputedStyle(h); return s.visibility !== "hidden" && Number(s.opacity) > 0.6 ? 1 : 0; }); if (v) ver = Date.now() - t0; }
  console.log(`# ${n} ${d} nombre visible a los ${ver} ms`); if (d === slug) { console.log("#   " + got.filter(([, f]) => !/\.js/.test(f)).map(([t, f]) => f + " " + t).join(" · ").slice(0, 280)); console.log("#   js hasta " + Math.max(0, ...got.filter(([, f]) => /\.js/.test(f)).map(([t]) => t))); }
  await p.waitForTimeout(200); emit(`${n}-${d}`, await p.screenshot({ type: "jpeg", quality: 60 })); await c.close(); }
process.exit(0);
