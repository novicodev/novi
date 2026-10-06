import { mkdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { resolveSharedRuntimeTheme } from "../src/invitations/runtime/theme";
import { resolveSurfaceTokens } from "../src/invitations/runtime/semanticSurfaces";

const stylesheet = readFileSync("src/invitations/implementations/shared-runtime/v1/shared-runtime.css", "utf8");
const output = "docs/qa/issue-217";

function tokens(values: Record<string, string>): string {
  return Object.entries(values).map(([key, value]) => `${key}:${value}`).join(";");
}

function fixture(palette: "ivory-gold" | "midnight-lilac") {
  const theme = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", colorPalette: palette });
  const frame = (id: string, surface: "canvas" | "soft" | "contrast", density: string, width: string, layout: string, content: string) =>
    `<section class="shared-runtime__frame" data-beat="${id}" data-surface-role="${surface}" data-density="${density}" data-width="${width}" data-alignment="center" data-layout="${layout}" data-transition="surface-shift" style="${tokens(resolveSurfaceTokens({ surface }, theme.surfaces))}"><div class="shared-runtime__frame-content">${content}</div></section>`;
  const hero = `<div class="shared-runtime__hero" data-hero-height="compact" data-hero-focal-point="top" data-hero-text-zone="bottom" data-hero-text-alignment="center" data-hero-overlay="solid-panel" data-hero-has-media="false"><div class="shared-runtime__hero-media"><div class="shared-runtime__hero-fallback"></div></div><div class="shared-runtime__hero-copy"><h1 id="title">Una celebración para Ana</h1><p class="shared-runtime__protagonist">Ana María</p></div></div>`;
  const moments = `<div class="shared-runtime__moments"><article><h2>Ceremonia</h2><dl><div><dt>Fecha</dt><dd>3 de octubre</dd></div><div><dt>Hora</dt><dd>5:00 p. m.</dd></div></dl></article><article><h2>Recepción</h2><dl><div><dt>Fecha</dt><dd>3 de octubre</dd></div><div><dt>Hora</dt><dd>7:00 p. m.</dd></div></dl></article></div><div class="shared-runtime__countdown"><div><span><strong>12</strong><small>Días</small></span><span><strong>08</strong><small>Horas</small></span></div></div>`;
  const venue = `<div class="shared-runtime__venues"><section><h2>Casa Loma</h2><address>Calle 1, Bogotá</address><a href="https://maps.google.com/?q=Casa+Loma">Cómo llegar</a></section></div>`;
  const response = `<div class="shared-runtime__rsvp"><h2>Confirmación</h2><a href="https://wa.me/573001234567">Confirmar por WhatsApp</a></div><section class="shared-runtime__narrative"><p>Nos alegrará compartir este día contigo.</p></section>`;
  return `<html lang="es"><head><style>body{margin:0}${stylesheet}</style></head><body><main class="shared-runtime" style="${tokens(theme.tokens)}">${frame("hero", "canvas", "spacious", "full", "feature", hero)}${frame("moments", "soft", "balanced", "content", "cluster", moments)}${frame("venue", "canvas", "balanced", "content", "split", venue)}${frame("response", "contrast", "spacious", "text", "stack", response)}</main></body></html>`;
}

for (const palette of ["ivory-gold", "midnight-lilac"] as const) {
  test(`composition stays readable and keyboard accessible: ${palette}`, async ({ page }) => {
    mkdirSync(output, { recursive: true });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.setContent(fixture(palette));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(page.locator("[data-beat]")).toHaveCount(4);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const response = page.locator('[data-beat="response"]');
      const colors = await response.evaluate((element) => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, color: style.color };
      });
      expect(colors.background).not.toBe(colors.color);
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Cómo llegar" })).toBeFocused();
      await page.keyboard.press("Tab");
      const action = page.getByRole("link", { name: "Confirmar por WhatsApp" });
      await expect(action).toBeFocused();
      expect(await action.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
      await page.screenshot({ path: `${output}/composition-${palette}-${width}.png`, fullPage: true });
    }
  });
}
