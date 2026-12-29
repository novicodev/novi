import { chromium } from "@playwright/test"; import sharp from "sharp";
const b = await chromium.launch({ channel: "chrome" });
const emit = async (n, buf, w) => { const s = (await sharp(buf).resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer()).toString("base64"); for (let i = 0; i < s.length; i += 8000) console.log(`IMG ${n} ${s.slice(i, i + 8000)}`); };
await Promise.all([[1440, 860], [1024, 800], [768, 900], [390, 760], [320, 640]].map(async ([w, h]) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 700 ? 2 : 1, isMobile: w < 700, hasTouch: w < 700 })).newPage(); p.on("pageerror", (e) => console.log("Error", w, e.message));
  p.on("console", (m) => m.type() === "error" && console.log("# consola", w, m.text().slice(0, 200)));
  const va = async (q) => { await p.goto("http://localhost:3000/invitaciones" + q); await p.addStyleTag({ content: "aside[aria-labelledby=advertising-title]{display:none!important}" }); await p.waitForTimeout(1200); };
  const foto = async (n) => { await p.waitForTimeout(1300); await emit(`${w}-${n}`, await p.screenshot(), w < 700 ? 600 : 1000); };
  await va(""); console.log("#", w, "primera portada a", await p.evaluate(() => Math.round(document.querySelector("article img").getBoundingClientRect().top)), "desborde", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await foto("a"); await p.evaluate(() => scrollTo(0, 900)); await foto("b-bajando");
  for (const [n, t] of [["c-clasicas", "linea=clasicas"], ["d-movimiento", "linea=en-movimiento"], ["e-boda", "evento=boda"]]) { await p.click(`a[href*="${t}"]`); await foto(n); }
  await va("?evento=cumpleanos"); await foto("f-vacia"); await va("?utm_source=invitacion&utm_medium=firma&utm_content=olivo"); await foto("g-firma");
}));
await b.close(); process.exit(0);
