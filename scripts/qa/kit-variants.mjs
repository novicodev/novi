/** Synthetic component QA only: no application route, credentials, DB or publication. */
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

// Reuse Vitest's installed Vite toolchain; no additional dependency.
const require = createRequire(import.meta.url);
const vitestRequire = createRequire(require.resolve("vitest/package.json"));
const { createServer } = await import(vitestRequire.resolve("vite"));
const root = process.cwd();
const output = path.resolve(process.argv[2] ?? "/tmp/novi-kit-qa");
await mkdir(output, { recursive: true });
const fixtures = {};
let server;
const entry = `
import React from "react";
import { createRoot } from "react-dom/client";
import "/src/app/globals.css";
import Rosa from "/src/invitations/templates/rosa-ceremonial/v1/Invitation.tsx";
import Xv from "/src/invitations/templates/xv-romantico/v1/Invitation.tsx";
import { projectRosa } from "/src/invitations/templates/rosa-ceremonial/v1/project.ts";
import { projectXvRomantico } from "/src/invitations/templates/xv-romantico/v1/project.ts";
import { Countdown as RosaCountdown } from "/src/invitations/templates/rosa-ceremonial/v1/components/Countdown.tsx";
import { Countdown as XvCountdown } from "/src/invitations/templates/xv-romantico/v1/components/Countdown.tsx";
const { template, config, photo } = window.fixture;
const rosa = template === "rosa";
const assets = photo ? [{ role: "hero", path: "runtime/synthetic/portrait.webp", src: "/tests/fixtures/runtime/media/portrait-a.webp", alt: "Retrato sintético Novi" }] : [];
const data = (rosa ? projectRosa : projectXvRomantico)({ config, assets });
createRoot(document.getElementById("app")).render(React.createElement(rosa ? Rosa : Xv, { data }));
window.showEditorial = () => {
  const current = document.querySelector('[aria-label="Tiempo hasta la celebración"]');
  const mount = document.createElement("div");
  current.replaceWith(mount);
  createRoot(mount).render(React.createElement(rosa ? RosaCountdown : XvCountdown, { target: config.publicFacts.event.startsAt, variant: "editorial" }));
};
`;
server = await createServer({
  configFile: false,
  root,
  resolve: { alias: { "@": path.join(root, "src") } },
  ssr: { noExternal: ["server-only"] },
  server: { host: "127.0.0.1", port: 3207, strictPort: true },
  plugins: [{
    name: "synthetic-kit-qa",
    resolveId(id) {
      if (id === "server-only") return "\0qa-server-only";
      if (id === "virtual:kit-qa") return "\0kit-qa";
    },
    load(id) {
      if (id === "\0qa-server-only") return "export {};";
      if (id === "\0kit-qa") return entry;
    },
    configureServer(vite) {
      vite.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/qa?")) return next();
        const url = new URL(req.url, "http://127.0.0.1:3207");
        const template = url.searchParams.get("template") === "rosa" ? "rosa" : "xv";
        const reduced = url.searchParams.get("reduced") === "true";
        const fixture = { template, config: fixtures[`${template}-${reduced}`], photo: url.searchParams.get("photo") === "true" };
        const html = await vite.transformIndexHtml("/qa", `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kit synthetic QA</title><body><div id="app"></div><script>window.fixture=${JSON.stringify(fixture).replaceAll("<", "\\u003c")}</script><script type="module">import "virtual:kit-qa";</script></body></html>`);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html);
      });
    },
  }],
});
let browser;
const measurements = [];
try {
  for (const [key, id, compileName, fixtureName] of [
    ["rosa", "rosa-ceremonial", "compileRosa", "rosaFixtureInput"],
    ["xv", "xv-romantico", "compileXvRomantico", "xvRomanticoFixtureInput"],
  ]) {
    const compiler = await server.ssrLoadModule(`/src/invitations/templates/${id}/v1/compile.ts`);
    const source = await server.ssrLoadModule(`/src/invitations/templates/${id}/v1/fixtures.ts`);
    for (const reduced of [false, true]) {
      const result = compiler[compileName](source[fixtureName](reduced));
      if (!result.ok) throw new Error(JSON.stringify(result.errors));
      fixtures[`${key}-${reduced}`] = result.data;
    }
  }
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => { Date.now = () => Date.parse("2026-10-22T12:00:00Z"); });
  for (const template of ["rosa", "xv"]) for (const reduced of [false, true]) for (const photo of [false, true]) {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`http://127.0.0.1:3207/qa?template=${template}&reduced=${reduced}&photo=${photo}`);
      await page.locator("h1").waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.decode()));
      });
      await page.locator('[aria-label="Tiempo hasta la celebración"] b').first().filter({ hasText: /\d/ }).waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) throw new Error(`Overflow: ${template}/${reduced}/${photo}/${width}`);
      const key = `${template}-${reduced ? "reduced" : "abundant"}-${photo ? "photo" : "no-photo"}-${width}`;
      await page.screenshot({ path: path.join(output, `${key}.png`), fullPage: true });
      measurements.push({ key, overflow, fonts: await page.evaluate(() => document.fonts.status) });
      if (!process.argv.includes("--baseline") && !reduced && photo) {
        await page.evaluate(() => window.showEditorial());
        await page.locator('[data-variant="editorial"]').waitFor();
        await page.locator('[data-beat="date"]').scrollIntoViewIfNeeded();
        const fits = await page.locator('[data-variant="editorial"]').evaluate((el) => el.scrollWidth <= el.clientWidth);
        if (!fits) throw new Error(`Editorial overflow: ${template}/${width}`);
        await page.locator('[data-beat="date"]').screenshot({ path: path.join(output, `${template}-editorial-${width}.png`) });
        const contrast = await page.locator('[data-variant="editorial"]').evaluate((el) => getComputedStyle(el).color);
        for (const motion of ["no-preference", "reduce"]) {
          await page.emulateMedia({ reducedMotion: motion });
          const animation = await page.locator('[data-variant="editorial"]').evaluate((el) => getComputedStyle(el).animationName);
          if (animation !== "none") throw new Error(`Unexpected countdown motion: ${animation}`);
        }
        measurements.push({ key: `${template}-editorial-${width}`, overflow: !fits, color: contrast, animation: "none" });
      }
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
  await writeFile(path.join(output, "measurements.json"), JSON.stringify(measurements, null, 2) + "\n");
  console.log(`PASS: ${measurements.length} component/viewport checks; screenshots in ${output}`);
} finally {
  await browser?.close();
  await server.close();
}
