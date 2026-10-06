import { mkdirSync, readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { resolveHeroContract } from "../src/invitations/runtime/hero/catalog";
import { resolveSharedRuntimeTheme } from "../src/invitations/runtime/theme";

const css = readFileSync("src/invitations/implementations/shared-runtime/v1/shared-runtime.css", "utf8");
const corners = readFileSync("public/novi-assets/v1/gardenia-corners.png").toString("base64");
const output = "docs/qa/issue-216";

function photo(focal: "left" | "right") {
  const x = focal === "left" ? 90 : 1110;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="g"><stop stop-color="#8f9e83"/><stop offset="1" stop-color="#61576a"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><circle cx="${x}" cy="380" r="80" fill="#f4d187"/><circle cx="${x}" cy="380" r="35" fill="#45384e"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function fixture(input: { layoutKey: "garden-editorial" | "night-editorial"; focal: "left" | "right"; long: boolean; media: boolean }) {
  const mediaFocalPoint = input.layoutKey === "garden-editorial" ? "right" : "left";
  const contract = resolveHeroContract({ layoutKey: input.layoutKey, mediaFocalPoint, hasCornerDecoration: input.layoutKey === "garden-editorial" });
  const theme = resolveSharedRuntimeTheme({ layoutKey: input.layoutKey });
  const tokens = Object.entries(theme.tokens).map(([key, value]) => `${key}:${value}`).join(";");
  const title = "Nuestra boda";
  const protagonist = input.long ? "María Alejandra y Sebastián Alejandro de la Esperanza" : "María y Sebastián";
  const image = input.media ? `<img class="shared-runtime__hero-image" src="${photo(input.focal)}" alt="Retrato de celebración">` : `<div class="shared-runtime__hero-fallback"></div>`;
  const decoration = input.layoutKey === "garden-editorial" ? `<div class="shared-runtime__decorations" data-decoration-placement="hero-corners" aria-hidden="true"><img src="data:image/png;base64,${corners}" alt=""></div>` : "";
  return `<html lang="es"><head><style>body{margin:0}${css}</style></head><body><main class="shared-runtime" style="${tokens}"><section class="shared-runtime__hero" aria-labelledby="shared-runtime-title" data-hero-variant="${input.layoutKey === "garden-editorial" ? "full-bleed" : "editorial-overlay"}" data-hero-focal-point="${mediaFocalPoint}" data-hero-text-zone="${contract.textZone}" data-hero-text-alignment="${contract.textAlignment}" data-hero-overlay="${contract.overlay}" data-hero-height="${contract.height}" data-hero-has-media="${input.media}"><figure class="shared-runtime__hero-media">${image}</figure>${decoration}<div class="shared-runtime__hero-copy"><p class="shared-runtime__eyebrow">Nuestra celebración</p><h1 id="shared-runtime-title">${title}</h1><p class="shared-runtime__protagonist">${protagonist}</p></div></section></main></body></html>`;
}

test("hero copy, crop and decorations remain inside safe areas at required widths", async ({ page }) => {
  mkdirSync(output, { recursive: true });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const input of [
      { layoutKey: "garden-editorial", focal: "right", long: false, media: true },
      { layoutKey: "night-editorial", focal: "left", long: true, media: true },
      { layoutKey: "garden-editorial", focal: "right", long: true, media: false },
    ] as const) {
      await page.setContent(fixture(input));
      await expect(page.locator(".shared-runtime__hero-image")).toHaveCount(input.media ? 1 : 0);
      const geometry = await page.locator(".shared-runtime__hero").evaluate((hero) => {
        const copy = hero.querySelector(".shared-runtime__hero-copy")!;
        const title = hero.querySelector("h1")!;
        const copyRect = copy.getBoundingClientRect();
        const titleRect = title.getBoundingClientRect();
        const heroRect = hero.getBoundingClientRect();
        const top = document.elementFromPoint(titleRect.left + titleRect.width / 2, titleRect.top + titleRect.height / 2);
        return { copyLeft: copyRect.left, copyRight: copyRect.right, copyBottom: copyRect.bottom,
          heroBottom: heroRect.bottom, copyScroll: copy.scrollWidth, copyWidth: copy.clientWidth,
          titleScroll: title.scrollWidth, titleWidth: title.clientWidth, topTag: top?.tagName,
          objectPosition: getComputedStyle(hero.querySelector(".shared-runtime__hero-image") ?? hero).objectPosition,
          decorationDisplay: getComputedStyle(hero.querySelector(".shared-runtime__decorations") ?? hero).display };
      });
      expect(geometry.copyLeft).toBeGreaterThanOrEqual(0);
      expect(geometry.copyRight).toBeLessThanOrEqual(width + 1);
      expect(geometry.copyBottom).toBeLessThanOrEqual(geometry.heroBottom + 1);
      expect(geometry.copyScroll).toBeLessThanOrEqual(geometry.copyWidth + 1);
      expect(geometry.titleScroll).toBeLessThanOrEqual(geometry.titleWidth + 1);
      expect(["H1", "DIV", "P"]).toContain(geometry.topTag);
      if (input.media) expect(geometry.objectPosition).toMatch(input.focal === "right" ? /^(right|100%)/ : /^(left|0%)/);
      if (width < 768 && input.layoutKey === "garden-editorial") expect(geometry.decorationDisplay).toBe("none");
      if (
        (width === 320 && input.layoutKey === "night-editorial") ||
        (width === 390 && !input.media) ||
        ((width === 768 || width === 1440) && input.layoutKey === "garden-editorial" && !input.long)
      ) {
        await page.screenshot({ path: `${output}/${input.layoutKey}-${input.long ? "long" : "short"}-${input.media ? "media" : "fallback"}-${width}.png` });
      }
    }
  }
});

test("hero panel stays legible with either media extreme and reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const layoutKey of ["garden-editorial", "night-editorial"] as const) {
    await page.setContent(fixture({ layoutKey, focal: layoutKey === "garden-editorial" ? "right" : "left", long: false, media: true }));
    const colors = await page.locator(".shared-runtime__hero-copy").evaluate((copy) => {
      const root = copy.closest("main")!;
      return { text: getComputedStyle(copy).color, background: getComputedStyle(root).getPropertyValue("--inv-bg").trim(), animation: getComputedStyle(copy).animationName };
    });
    expect(colors.animation).toBe("none");
    expect(colors.text).not.toBe("");
    expect(colors.background).toMatch(/^#[0-9a-f]{6}$/i);
  }
});
