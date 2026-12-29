import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" });
const send = (name, buffer) => { const s = buffer.toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${name} ${s.slice(i, i + 8000)}`); };
const { readFileSync } = await import("node:fs"); const base = (/https?:\/\/localhost:4321[\w/-]*/.exec(readFileSync("/tmp/p.log", "utf8")) ?? ["http://localhost:4321/"])[0];
for (const [name, width, height] of [["390", 390, 844], ["360", 360, 640], ["pc", 1440, 900]]) {
  const c = await b.newContext({ viewport: { width, height }, isMobile: width < 800, hasTouch: width < 800 }), p = await c.newPage(); await p.goto(base); await p.waitForTimeout(1500); await p.getByText(/abrir invitación/i).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(2500);
  for (let y = 0; y < 1; y += 0.1) { await p.evaluate((s) => scrollTo(0, document.documentElement.scrollHeight * s), y); await p.waitForTimeout(150); }
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const n = document.querySelector(".hecha-con-novi"); if (!n) return null; const q = n.getBoundingClientRect(), at = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return { w: Math.round(q.width), h: Math.round(q.height), x: Math.round(q.x + q.width / 2), y: Math.round(q.bottom), alto: innerHeight, libre: n.contains(at), color: getComputedStyle(n).color, fuente: getComputedStyle(n).font.slice(0, 60), href: n.href, lado: document.documentElement.scrollWidth > innerWidth + 1 }; });
  console.log(`${r?.libre && r.h >= 44 ? "BIEN" : "MAL"} ${name} ${JSON.stringify(r)}`); send(name, await p.screenshot({ type: "jpeg", quality: 75 }));
}
await b.close();
