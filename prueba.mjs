import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const b = await chromium.launch({ channel: "chrome" }), out = [];
const ok = (n, v) => out.push(`${v ? "BIEN" : "MAL"} ${n}`);
for (const [who, url] of [["prototipo", "http://localhost:4173/"], ["plantilla", "http://localhost:3000/dev/farolitos"]]) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/foto|favicon/.test(m.text() + m.location().url)) errors.push(m.text().slice(0, 300)); });
  await p.goto(url); await p.waitForSelector("[data-live]");
  const has = (id) => p.locator(`[data-scene="${id}"]`).count();
  if (who === "prototipo") {
    await p.locator("#datos summary").click();
    const field = (label) => p.locator("#datos label", { hasText: label }).locator("input, select").first();
    ok("sobres visibles", (await has("gifts")) === 1); await field("Regalos").selectOption("none"); await p.waitForTimeout(200); ok("no mencionar regalos quita la sección", (await has("gifts")) === 0);
    await field("Ceremonia").uncheck(); await p.waitForTimeout(200); ok("sin ceremonia", (await has("ceremony")) === 0);
    await field("Bus").check(); await p.waitForTimeout(200); ok("con bus", (await has("transport")) === 1);
    await field("Vestuario").selectOption("unspecified"); await field("Colores").fill("lila y verde"); await field("Colores").blur(); await p.waitForTimeout(200); ok("colores escritos", /Lila, Verde/.test(await p.locator('[data-scene="colors"]').textContent()));
    await field("Nombre").fill("Luz"); await field("Nombre").blur(); await p.waitForTimeout(200); ok("nombre", (await p.locator("h1").textContent()) === "Luz");
    await p.locator("#datos summary").click();
  }
  await p.locator('[data-t="yes"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
  await p.locator('[data-t="yes"]').evaluate((n) => { n.addEventListener("click", (e) => e.preventDefault()); n.click(); });
  ok(`${who}: pide el nombre`, /Primero/.test(await p.locator('[data-t="status"]').textContent()));
  await p.locator('[data-t="field"]').fill("Tía Mónica"); await p.locator('[data-t="yes"]').evaluate((n) => n.click()); await p.waitForTimeout(300);
  ok(`${who}: confirma`, /Te espero/.test(await p.locator('[data-t="status"]').textContent()));
  if (who === "plantilla") ok("enlace de WhatsApp con el nombre", decodeURIComponent(await p.locator('[data-t="yes"]').getAttribute("href")).includes("Tía Mónica"));
  const units = p.locator("[data-unit=seconds]"); await units.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const one = await units.textContent(); await p.waitForTimeout(1300); ok(`${who}: la cuenta avanza`, /\d/.test(one) && one !== await units.textContent());
  await p.setViewportSize({ width: 700, height: 900 }); await p.waitForTimeout(700); ok(`${who}: cambia de tamaño`, (await p.locator("[data-live]").count()) === 1);
  ok(`${who}: sin errores ${errors.join(" | ")}`, !errors.length);
}
await b.close(); console.log(out.join("\n"));
