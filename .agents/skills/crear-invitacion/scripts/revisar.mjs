#!/usr/bin/env node
/**
 * node revisar.mjs <url> [--salida carpeta] [--casos normal,completo,minimo,largo] [--ritmo]
 * Recorre la invitación en un navegador de verdad, a tamaños de celular, tableta y
 * computador, y busca lo que se rompe siempre. Sirve para el prototipo y para /dev/<slug>.
 * Con --ritmo suma una tira de la bajada completa, con los pasos entre secciones, para mirar cómo se cuenta.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals: [address] } = parseArgs({ allowPositionals: true, options: { salida: { type: "string", default: "revision" }, casos: { type: "string", default: "normal,completo,minimo,largo" }, ritmo: { type: "boolean", default: false } } });
if (!address) { console.error("Uso: revisar.mjs <url> [--salida carpeta] [--casos normal,largo] [--ritmo]"); process.exit(1); }
const require = createRequire(join(process.cwd(), "package.json"));
let chromium;
try { ({ chromium } = require("@playwright/test")); } catch { console.error("Falta Playwright. Está en el repositorio: pnpm install, y si no hay navegador, pnpm exec playwright install chromium."); process.exit(1); }

/** `bar` is the height of the browser bar, which hides while going down. */
const SCREENS = [
  { name: "360", width: 360, height: 640, bar: 56, cases: "all" }, { name: "390", width: 390, height: 844, bar: 100, cases: "all" },
  { name: "430", width: 430, height: 932, bar: 100 }, { name: "tableta", width: 820, height: 1180, bar: 0 }, { name: "computador", width: 1440, height: 900, bar: 0 },
  { name: "390-quieto", width: 390, height: 844, bar: 100, still: true },
];
const cases = values.casos.split(","), found = new Map(), slow = [];
/** The same problem on several screens is one line. */
const note = (where, text) => found.set(text, (found.get(text) ?? new Set()).add(where));
const link = (sample) => { const url = new URL(address); url.searchParams.set("caso", sample); url.searchParams.set("panel", "0"); return url.href; };
mkdirSync(values.salida, { recursive: true });

/** Runs in the page, with one section on screen. */
function inspect({ id }) {
  const tall = (unit) => { const node = document.createElement("div"); node.style.cssText = `position:fixed;top:0;width:0;height:100${unit}`; document.body.append(node); const { height } = node.getBoundingClientRect(); node.remove(); return height; };
  // `svh` is the screen with the bar visible, where the texts must fit; `lvh`, with it hidden, is what the art must fill.
  const W = document.documentElement.clientWidth, H = tall("svh"), full = tall("lvh"), problems = [];
  const section = document.querySelector(`[data-scene="${id}"]`), stage = section.firstElementChild, live = document.querySelector("[data-live]");
  const short = (node) => `"${(node.textContent || node.placeholder || node.tagName).trim().slice(0, 32)}"`;
  const hidden = (node) => { for (let part = node; part && part !== section; part = part.parentElement) { const style = getComputedStyle(part); if (style.visibility === "hidden" || Number(style.opacity) < 0.5) return true; } return false; };
  // `data-ending` is what only shows after answering.
  const texts = [...stage.querySelectorAll("h1, h2, p, a, input, button, [data-unit]")].filter((node) => !node.closest("[data-spoken], [data-ending], [aria-hidden=true], noscript") && (node.textContent.trim() || node.matches("input")) && node.getClientRects().length);
  const boxes = texts.map((node) => {
    if (node.matches("a, input, button")) return { node, rects: [node.getBoundingClientRect()] };
    const range = document.createRange(); range.selectNodeContents(node);
    return { node, rects: [...range.getClientRects()].filter(({ width }) => width > 1) };
  });
  if (document.documentElement.scrollWidth > W + 1) problems.push("la página se mueve hacia los lados");
  if (live && stage.getBoundingClientRect().height < full - 1) problems.push("queda una franja vacía abajo cuando se esconde la barra del navegador");
  for (const { node, rects } of boxes) {
    if (hidden(node)) { problems.push(`${short(node)} no se ve al terminar la sección`); continue; }
    if (parseFloat(getComputedStyle(node).fontSize) < 14) problems.push(`${short(node)} tiene letra de menos de 14 px`);
    if (rects.some(({ left, right }) => left < -1 || right > W + 1)) problems.push(`${short(node)} se sale por un lado`);
    // A section marked `data-long` goes on rising while its long answer is read: only its end must be on screen.
    if (live && rects.some(({ top, bottom }) => (top < -1 && !("long" in section.dataset)) || bottom > H + 1)) problems.push(`${short(node)} queda cortado o debajo de la barra del navegador`);
    if (node.matches("a, input, button") && rects[0].height < 44) problems.push(`${short(node)} es difícil de tocar: mide ${Math.round(rects[0].height)} px de alto`);
  }
  for (const button of stage.querySelectorAll("[data-gallery] button")) {
    const { left, right, top, bottom, width, height } = button.getBoundingClientRect();
    if (hidden(button) || getComputedStyle(button).pointerEvents === "none") continue;
    if (width < 44 || height < 44) problems.push(`una foto es difícil de tocar: mide ${Math.round(width)} × ${Math.round(height)} px`);
    if (left < -1 || right > W + 1 || (live && (top < -1 || bottom > H + 1))) problems.push("una foto se sale de la pantalla");
  }
  const music = document.querySelector("audio")?.parentElement?.querySelector("button")?.getBoundingClientRect();
  if (music) for (const { node, rects } of boxes) if (!hidden(node) && rects.some((text) => text.left < music.right - 2 && text.right > music.left + 2 && text.top < music.bottom - 2 && text.bottom > music.top + 2)) problems.push(`el botón de la canción tapa ${short(node)}`);
  for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < boxes.length; k++) {
    const [a, b] = [boxes[i], boxes[k]];
    if (a.node.contains(b.node) || b.node.contains(a.node)) continue;
    // Line boxes are taller than their letters, so a small overlap is not a collision.
    if (a.rects.some((one) => b.rects.some((two) => Math.min(one.right, two.right) - Math.max(one.left, two.left) > 4 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > Math.min(one.height, two.height) * 0.3))) problems.push(`${short(a.node)} choca con ${short(b.node)}`);
  }
  return problems;
}

let browser;
try { browser = await chromium.launch(); } catch {
  try { browser = await chromium.launch({ channel: "chrome" }); } catch { console.error("No hay navegador. Instala el de Playwright (pnpm exec playwright install chromium) o Google Chrome."); process.exit(1); }
}
/** Waits until the scene stops moving, instead of a fixed time. */
const settle = (page) => page.evaluate(async () => {
  const picture = () => [...document.querySelectorAll("[data-scene] h1, [data-scene] [data-t], [data-scene] canvas")].map((node) => node.style.cssText).join();
  for (let same = 0, before = "", tries = 0; same < 3 && tries < 12; tries++) { await new Promise((resolve) => setTimeout(resolve, 100)); const now = picture(); same = now === before ? same + 1 : 0; before = now; }
  await new Promise((resolve) => setTimeout(resolve, 600));
});

async function review({ screen, sample }) {
  const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, isMobile: screen.width < 800, hasTouch: screen.width < 900, reducedMotion: screen.still ? "reduce" : "no-preference" });
  const page = await context.newPage(), where = `${screen.name} · ${sample}`, devtools = await context.newCDPSession(page);
  let weight = 0;
  page.on("pageerror", (error) => note(where, `error de la página: ${error.message}`));
  page.on("console", (message) => { if (message.type() === "error" && !/favicon|foto\.webp/.test(message.text() + message.location().url)) note(where, `error en la consola: ${message.text().slice(0, 160)}`); });
  page.on("response", async (response) => { if (/^(image|font)\//.test(response.headers()["content-type"] ?? "") && !/foto\.webp|xv-muestras/.test(response.url())) weight += (await response.body().catch(() => "")).length; });
  await page.goto(link(sample), { waitUntil: "load" });
  await page.waitForSelector("[data-scene]");
  await page.waitForSelector("[data-live]", { timeout: 6000 }).catch(() => note(where, "la invitación no se activó: se quedó en la página sencilla"));
  // Every page starts without a bar. Once it is set, a change of width makes the invitation build itself again.
  if (screen.bar) {
    await devtools.send("Emulation.setSmallViewportHeightDifferenceOverride", { difference: screen.bar }).catch(() => {});
    for (const width of [screen.width - 1, screen.width]) { await page.setViewportSize({ width, height: screen.height }); await page.waitForTimeout(400); }
    await page.waitForSelector("[data-live]", { timeout: 2000 }).catch(() => {});
  }
  const ids = await page.$$eval("[data-scene]", (nodes) => nodes.map((node) => node.dataset.scene)), shots = [];
  const heights = await page.evaluate(() => ["svh", "lvh"].map((unit) => { const node = document.createElement("div"); node.style.cssText = `position:fixed;height:100${unit}`; document.body.append(node); const { height } = node.getBoundingClientRect(); node.remove(); return height; }));
  if (heights[1] - heights[0] !== screen.bar) note("aviso", `no se pudo simular la barra del navegador (${heights.join(" y ")} px en ${screen.name}); mira el borde de abajo en un celular`);
  if (!screen.still) await page.waitForTimeout(5000);
  for (const id of ids) {
    // The end of the section, as when someone has just finished it.
    await page.evaluate((scene) => { const section = document.querySelector(`[data-scene="${scene}"]`), { top, bottom } = section.getBoundingClientRect(), { rest } = section.dataset, moving = document.querySelector("[data-live]") && !matchMedia("(prefers-reduced-motion: reduce)").matches; scrollTo({ top: scrollY + (rest && moving ? top + rest * innerHeight : bottom - innerHeight), behavior: "instant" }); }, id);
    if (screen.still) await page.waitForTimeout(150); else await settle(page);
    for (const problem of await page.evaluate(inspect, { id })) note(where, `${id}: ${problem}`);
    const file = join(values.salida, `${screen.name}-${sample}-${shots.length.toString().padStart(2, "0")}-${id}.jpg`);
    await page.screenshot({ path: file, type: "jpeg", quality: 70, scale: "css" });
    shots.push(file);
  }
  if (weight > 600_000) note("peso", `imágenes y fuentes suman ${Math.round(weight / 1000)} KB; el tope es 600 KB sin las fotos de la clienta`);
  // One picture with the whole invitation, to look at it at a glance and for the pull request.
  const sheet = await context.newPage(), wide = Math.min(screen.width, 480), columns = Math.min(shots.length, 6);
  await sheet.setViewportSize({ width: columns * (wide / 2 + 8) + 8, height: 600 });
  await sheet.setContent(`<body style="margin:0;padding:8px;display:grid;gap:8px;grid-template-columns:repeat(${columns},1fr);background:#888">${shots.map((file) => `<img style="width:100%" src="data:image/jpeg;base64,${readFileSync(file).toString("base64")}">`).join("")}`);
  await sheet.screenshot({ path: join(values.salida, `recorrido-${screen.name}-${sample}.jpg`), type: "jpeg", quality: 75, fullPage: true });
  await context.close();
}
/** A simple phone: four times slower than this computer, alone so that nothing else competes with it. */
async function measure() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await context.newPage();
  // The case with every section.
  await page.goto(link(cases.includes("completo") ? "completo" : cases[0]), { waitUntil: "load" });
  await page.waitForSelector("[data-live]", { timeout: 6000 }).catch(() => {});
  await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  for (const id of await page.$$eval("[data-scene]", (nodes) => nodes.map((node) => node.dataset.scene))) {
    const frame = await page.evaluate(async (scene) => {
      const { top, height } = document.querySelector(`[data-scene="${scene}"]`).getBoundingClientRect(), from = scrollY + top - innerHeight * 0.7, steps = 40, times = [];
      scrollTo({ top: from, behavior: "instant" });
      await new Promise((resolve) => setTimeout(resolve, 400));
      for (let i = 1, last = performance.now(); i <= steps; i++) { scrollTo({ top: from + (height * i) / steps, behavior: "instant" }); await new Promise(requestAnimationFrame); const now = performance.now(); times.push(now - last); last = now; }
      return times.sort((a, b) => a - b)[Math.floor(steps * 0.9)];
    }, id);
    if (frame > 50) slow.push(`${id}: ${Math.round(frame)} ms por cuadro`);
  }
  await context.close();
}
/** The whole way down, a picture every half screen: what the ends of the sections do not show. It is looked at, not graded. */
async function rhythm(sample) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await context.newPage(), frames = [], file = join(values.salida, `ritmo-390-${sample}.jpg`);
  await page.goto(link(sample), { waitUntil: "load" });
  await page.waitForSelector("[data-live]", { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(5000);
  const sections = await page.$$eval("[data-scene]", (nodes) => nodes.map((node) => ({ id: node.dataset.scene, top: node.getBoundingClientRect().top + scrollY })));
  const { end, step } = await page.evaluate(() => ({ end: document.documentElement.scrollHeight - innerHeight, step: innerHeight / 2 }));
  for (let y = 0; ; y = Math.min(end, y + step)) {
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(500);
    frames.push({ id: sections.findLast(({ top }) => top <= y + step)?.id ?? "", image: (await page.screenshot({ type: "jpeg", quality: 60, scale: "css" })).toString("base64") });
    if (y >= end) break;
  }
  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: 1400, height: 600 });
  await sheet.setContent(`<body style="margin:0;padding:8px;display:grid;gap:8px 4px;grid-template-columns:repeat(10,1fr);background:#fff;font:13px system-ui">${frames.map(({ id, image }, i) => `<div>${id === frames[i - 1]?.id ? "&nbsp;" : `<b>${id}</b>`}<img style="width:100%;display:block" src="data:image/jpeg;base64,${image}"></div>`).join("")}`);
  await sheet.screenshot({ path: file, type: "jpeg", quality: 75, fullPage: true });
  await context.close();
  return `Bajada completa en ${file}. Pantallas hasta la sección siguiente: ${sections.map(({ id, top }, i) => `${id} ${(((sections[i + 1]?.top ?? end + step * 2) - top) / (step * 2)).toFixed(1)}`).join(", ")}.`;
}
const pending = SCREENS.flatMap((screen) => (screen.cases ? cases : cases.slice(0, 1)).map((sample) => ({ screen, sample })));
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => { for (let job; (job = pending.shift());) await review(job); }));
await measure();
const pace = values.ritmo ? await rhythm(cases.includes("completo") ? "completo" : cases[0]) : "";
if (/\/dev\//.test(address)) {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } }), page = await context.newPage();
  await page.goto(link(cases[0]));
  const text = await page.innerText("main").catch(() => "");
  if (!/\d{4}/.test(text) || !/\d:\d\d/.test(text)) note("sin JavaScript", "la página no muestra la fecha o la hora");
  await context.close();
}
await browser.close();
const lines = [...[...found].map(([text, places]) => `- ${text} (${[...places].sort().join("; ")})`), ...slow.map((text) => `- celular sencillo (simulado): ${text}, se puede sentir lento`)];
const report = `# Revisión de ${address}\n\n${lines.length ? `${lines.length} cosas por mirar:\n\n${lines.join("\n")}` : "Sin problemas en lo que se revisa solo."}\n${pace && `\n${pace}\n`}\nFalta siempre: mirar las imágenes${pace ? " recorrido-*.jpg y ritmo-*.jpg" : " recorrido-*.jpg"} y abrirla en un celular real.\n`;
writeFileSync(join(values.salida, "resumen.md"), report);
console.log(report);
process.exitCode = lines.length ? 2 : 0;
