import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HeroCollage } from "./HeroCollage";

/**
 * HeroCollage behavior (public-landing R4).
 * Asserts the verbatim claim with its serif-italic accent on "algo especial",
 * the two crossfade layers the CSS keyframes target, and the moodboard's
 * collage geometry: each layer is THREE individually-positioned single minis
 * (not a stacked column), the same three slots in both layers, and the two
 * layers carry DIFFERENT event sets ("la marca permanece, los eventos cambian").
 * Slot coordinates follow the approved moodboard (left-top rotate -6deg /
 * right-mid rotate +5deg z2 / left-bottom rotate -2deg z3).
 */
function text(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

/** Slice the rendered HTML of one crossfade layer (layers are siblings). */
function layer(html: string, which: "a" | "b"): string {
  const aAt = html.indexOf("hero-layer-a");
  const bAt = html.indexOf("hero-layer-b");
  expect(aAt).toBeGreaterThanOrEqual(0);
  expect(bAt).toBeGreaterThan(aAt);
  return which === "a" ? html.slice(aAt, bAt) : html.slice(bAt);
}

/** Moodboard slot geometry (hero .cycle, snapshot lines 149–151). */
const SLOT_TOP_LEFT = ["left-[-6%]", "top-[4%]", "rotate-[-6deg]"];
const SLOT_MID_RIGHT = ["right-[-4%]", "top-[18%]", "rotate-[5deg]", "z-[2]"];
const SLOT_BOTTOM_LEFT = ["left-[8%]", "bottom-[-2%]", "rotate-[-2deg]", "z-[3]"];

describe("HeroCollage (R4)", () => {
  it("renders the verbatim claim with a serif-italic accent on 'algo especial'", () => {
    const html = renderToStaticMarkup(<HeroCollage />);
    expect(text(html)).toContain(
      "Tu evento merece algo especial desde el principio."
    );
    const accentMatch = html.match(/<em[^>]*>algo especial<\/em>/);
    expect(accentMatch).not.toBeNull();
  });

  it("exposes the two crossfade layers the CSS keyframes target", () => {
    const html = renderToStaticMarkup(<HeroCollage />);
    expect(html).toContain("hero-layer-a");
    expect(html).toContain("hero-layer-b");
  });

  it("keeps the kicker static (copy present, not driven by cycle state)", () => {
    expect(text(renderToStaticMarkup(<HeroCollage />))).toContain(
      "la marca permanece"
    );
  });

  it("lays out each crossfade layer as exactly three individually-positioned minis", () => {
    const html = renderToStaticMarkup(<HeroCollage />);
    for (const which of ["a", "b"] as const) {
      const miniCount = layer(html, which).match(/class="inv\s/g)?.length ?? 0;
      // Three single-mini slots per layer — NOT the four-mini stacked column.
      expect(miniCount).toBe(3);
    }
  });

  it("positions the same three slots in both layers (moodboard geometry)", () => {
    const html = renderToStaticMarkup(<HeroCollage />);
    for (const which of ["a", "b"] as const) {
      const layerHtml = layer(html, which);
      for (const cls of [
        ...SLOT_TOP_LEFT,
        ...SLOT_MID_RIGHT,
        ...SLOT_BOTTOM_LEFT,
      ]) {
        expect(layerHtml).toContain(cls);
      }
      // Every slot is a ~68% wide single mini.
      expect(layerHtml.match(/w-\[68%\]/g)?.length ?? 0).toBe(3);
    }
  });

  it("shows different events per layer — la marca permanece, los eventos cambian", () => {
    const html = renderToStaticMarkup(<HeroCollage />);
    const a = text(layer(html, "a"));
    const b = text(layer(html, "b"));
    // Layer A set (boda / XV / cumpleaños photo).
    for (const ev of ["Andrés", "SOFÍA", "Camila"]) {
      expect(a).toContain(ev);
      expect(b).not.toContain(ev);
    }
    // Layer B set (jazz / bautismo / cumple 40).
    for (const ev of ["Jazz night", "Bautismo", "MARTÍN"]) {
      expect(b).toContain(ev);
      expect(a).not.toContain(ev);
    }
  });
});