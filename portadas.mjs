import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
for (const slug of ["hilo-azul", "vitral", "jardin-de-papel", "dalia-coral"]) for (const [w, h] of [[800, 1000], [480, 600], [390, 520]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w === 800 ? 1 : 1600 / w / 2 })).newPage();
  await p.route("**/demo", async (r) => { const s = await r.fetch(); await r.fulfill({ response: s, body: (await s.text()).replace("</head>", '<style>aside,button[aria-label*="la canci"],a[href^="/request"]{display:none!important}html{scrollbar-width:none}</style></head>') }); });
  await p.goto(`http://localhost:3000/invitaciones/${slug}/demo`); await p.waitForSelector("[data-live],[data-sewn]"); await p.waitForTimeout(9000);
  const s = (await p.screenshot({ type: "jpeg", quality: 95 })).toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${slug}-${w} ${s.slice(i, i + 8000)}`);
}
await b.close();
