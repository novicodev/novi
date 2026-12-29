import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const url = process.argv[2], b = await chromium.launch({ channel: "chrome" }), ok = (n, v) => console.log(`${v ? "BIEN" : "MAL"} ${n}`), errors = [];
const send = async (p, name) => { const shot = (await p.screenshot({ type: "jpeg", quality: 70 })).toString("base64"); for (let i = 0; i < shot.length; i += 8000) console.log(`IMG ${name} ${shot.slice(i, i + 8000)}`); };
async function open(caso, options) {
  const c = await b.newContext(options); await c.route(/wa\.me|google|goo\.gl|tienda/, (r) => r.fulfill({ body: "afuera", contentType: "text/html" }));
  const p = await c.newPage(); p.on("pageerror", (e) => errors.push(`${caso} ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text() + m.location().url)) errors.push(`${caso} ${m.text().slice(0, 300)} ${m.location().url}`); });
  await p.goto(`${url}?caso=${caso}`); await p.waitForSelector("[data-live]"); await p.waitForTimeout(4500); return p;
}
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const to = async (p, id, extra = 0) => { await p.evaluate(([scene, more]) => { const e = document.querySelector(`[data-scene="${scene}"]`), { top } = e.getBoundingClientRect(); scrollTo({ top: scrollY + top + (Number(e.dataset.rest) + more) * innerHeight, behavior: "instant" }); }, [id, extra]); await p.waitForTimeout(1800); };
{
  const p = await open("completo", phone); await send(p, "a-portada");
  const popups = []; p.context().on("page", (q) => popups.push(q));
  for (const id of ["ceremony", "reception", "gifts"]) { await to(p, id); const link = p.locator(`[data-scene="${id}"] a[data-t=link]`), box = await link.boundingBox(); ok(`${id} enlace ${JSON.stringify(box)}`, box.height >= 44); await link.tap(); await p.waitForTimeout(600); ok(`${id} va a ${popups.at(-1)?.url()}`, popups.length); }
  await to(p, "ceremony", 0.5); await send(p, "b-paso");
  await to(p, "gallery"); await p.locator("[data-gallery] button").first().tap(); await p.waitForTimeout(700); ok("visor", await p.locator("dialog").evaluate((d) => d.open)); await send(p, "c-visor"); await p.keyboard.press("Escape");
  await to(p, "rsvp"); await p.locator('[data-t=field]').fill("Tía Mónica"); await send(p, "d-antes"); const n = popups.length; await p.locator('[data-t=yes]').tap(); await p.waitForTimeout(600); ok(`WhatsApp ${popups.at(-1)?.url()}`, popups.length > n);
  await p.bringToFront(); await p.waitForTimeout(500); await send(p, "e-guardando"); await p.waitForTimeout(3000); await send(p, "f-sellado");
  const again = p.locator("[data-t=again]"); console.log("# otra vez", JSON.stringify(await again.boundingBox())); await again.tap(); await p.waitForTimeout(3200); await send(p, "g-vuelve");
  await p.locator('[data-t=no]').tap(); await p.waitForTimeout(700); await p.bringToFront(); await p.waitForTimeout(3500); await send(p, "h-no");
}
for (const caso of ["normal", "minimo"]) { const p = await open(caso, phone); await to(p, "rsvp"); await p.locator('[data-t=yes]').tap(); await p.waitForTimeout(500); await send(p, `i-sin-nombre-${caso}`); await p.context().close(); }
{ const p = await open("largo", { ...phone, viewport: { width: 360, height: 640 } }); for (const [i, share] of [-1.6, -0.8, 0].entries()) { await to(p, "message", share); await send(p, `j-largo-${i}`); } await p.context().close(); }
{ const p = await open("largo", { ...phone, reducedMotion: "reduce", viewport: { width: 360, height: 640 } }); await p.evaluate(() => document.querySelector('[data-scene=message]').scrollIntoView()); await p.waitForTimeout(800); const shot = (await p.locator("[data-scene=message]").screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < shot.length; i += 8000) console.log(`IMG k-quieto-largo ${shot.slice(i, i + 8000)}`); await p.context().close(); }
{ const p = await (await b.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })).newPage(); await p.goto(`${url}?caso=normal`); await p.waitForTimeout(500); const shot = (await p.screenshot({ type: "jpeg", quality: 50, fullPage: true })).toString("base64"); for (let i = 0; i < shot.length; i += 8000) console.log(`IMG l-sin-guion ${shot.slice(i, i + 8000)}`); }
ok(`sin errores ${[...new Set(errors)].join(" | ").slice(0, 1500)}`, !errors.length); await b.close();
