import { readFileSync, mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { contrastRatio, resolveSharedRuntimeTheme } from "../src/invitations/runtime/theme";

const path = "src/invitations/implementations/shared-runtime/v1/shared-runtime.css";
const css = readFileSync(path, "utf8");
// Frozen pre-change CSS from origin/main 387adc1; works in shallow CI checkouts.
const before = readFileSync("tests/browser/fixtures/shared-runtime-before-215.css", "utf8");
const output = "docs/qa/issue-215";
// CSS fixture reproduces the existing renderer's RSVP markup; it does not publish an invitation.
const rsvp = '<a href="https://wa.me/573000000000?text=Confirmo" target="_blank" rel="noopener noreferrer">Confirmar por WhatsApp</a>';
function hex(rgb: string) {
  const channels = rgb.match(/\d+/g)?.slice(0, 3) ?? [];
  return "#" + channels.map((channel) => Number(channel).toString(16).padStart(2, "0")).join("");
}

for (const colorPalette of ["ivory-gold", "sage-rose", "midnight-lilac"] as const) {
  test(`RSVP text, CTA and focus remain readable: ${colorPalette}`, async ({ page }) => {
    const theme = resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", colorPalette });
    const tokens = Object.entries(theme.tokens).map(([key, value]) => `${key}:${value}`).join(";");
    const html = (stylesheet: string) => `<style>body{margin:0}${stylesheet}</style><main class="shared-runtime" style="${tokens}"><section class="shared-runtime__section shared-runtime__rsvp" aria-label="Confirmación"><p class="shared-runtime__eyebrow">Tu presencia</p><h2>¿Nos acompañas?</h2>${rsvp}</section></main>`;
    mkdirSync(output, { recursive: true });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 460 });
      await page.setContent(html(before));
      await page.screenshot({ path: `${output}/${colorPalette}-${width}-before.png` });
      await page.setContent(html(css));
      const link = page.getByRole("link", { name: "Confirmar por WhatsApp" });
      for (const state of ["default", "hover", "active", "focus"] as const) {
        if (state === "hover") await link.hover();
        if (state === "active") { await link.hover(); await page.mouse.down(); }
        if (state === "focus") { await page.mouse.move(0, 450); await page.mouse.up(); await page.setContent(html(css)); await page.keyboard.press("Tab"); }
        const colors = await link.evaluate((element) => {
          const style = getComputedStyle(element);
          const section = getComputedStyle(element.closest("section")!);
          return { foreground: style.color, background: section.backgroundColor, border: style.borderColor,
            focus: style.outlineColor, outline: style.outlineStyle, width: style.outlineWidth };
        });
        expect(contrastRatio(hex(colors.foreground), hex(colors.background))).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(hex(colors.border), hex(colors.background))).toBeGreaterThanOrEqual(3);
        if (state === "focus") {
          expect(colors.outline).toBe("solid");
          expect(colors.width).toBe("2px");
          expect(contrastRatio(hex(colors.focus), hex(colors.background))).toBeGreaterThanOrEqual(3);
        }
      }
      await page.screenshot({ path: `${output}/${colorPalette}-${width}-after.png` });
    }
  });
}
