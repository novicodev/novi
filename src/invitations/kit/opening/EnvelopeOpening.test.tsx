import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnvelopeOpening } from "./EnvelopeOpening";
import { openingPalettes, paletteVars } from "./palettes";

const props = {
  monogram: "SJ", names: ["Sandra", "Jaime"] as [string, string], dateLabel: "19 · 12 · 2026",
  openLabel: "Abrir la invitación de Sandra y Jaime", anchors: () => ({}),
};

describe("EnvelopeOpening server markup", () => {
  it("is a labelled modal dialog with one open action and a visible skip control", () => {
    const html = renderToStaticMarkup(<EnvelopeOpening {...props} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html.match(/aria-label="Abrir la invitación de Sandra y Jaime"/g)?.length).toBe(2);
    expect(html).toContain("Ver invitación directamente");
  });

  it("keeps every decorative layer out of the accessibility tree", () => {
    const html = renderToStaticMarkup(<EnvelopeOpening {...props} variant="fullscreen" />);
    expect(html).toContain('data-variant="fullscreen"');
    expect(html).toMatch(/<div class="[^"]*envelope[^"]*" aria-hidden="true"/);
  });

  it("renders the twin text anchors the hero will receive and the three wax shards", () => {
    const html = renderToStaticMarkup(<EnvelopeOpening {...props} />);
    for (const anchor of ["kicker", "first", "amp", "second", "date"]) expect(html).toContain(`data-card-anchor="${anchor}"`);
    expect(html.match(/data-part="shard[123]"/g)?.length).toBe(3);
  });
});

describe("fourfold variant", () => {
  it("renders four hinged flaps, the seal on the right flap, and optional keepsake/ornaments", () => {
    const html = renderToStaticMarkup(<EnvelopeOpening {...props} variant="fourfold" keepsake={<i data-testid="k" />} />);
    for (const flap of ["flapT", "flapB", "flapL", "flapR"]) expect(html).toContain(`data-part="${flap}"`);
    expect(html).toContain('data-part="keepsake"');
    expect(html).toContain('data-part="ornamentR"');
    expect(html).not.toContain('data-part="shard1"');
    const withoutExtras = renderToStaticMarkup(<EnvelopeOpening {...props} variant="fourfold" ornaments={false} />);
    expect(withoutExtras).not.toContain('data-part="keepsake"');
    expect(withoutExtras).not.toContain('data-part="ornamentR"');
  });
});

describe("paletteVars", () => {
  it("maps every palette token to a CSS custom property", () => {
    for (const palette of Object.values(openingPalettes)) {
      const vars = paletteVars(palette) as Record<string, string>;
      expect(vars["--eo-paper"]).toBe(palette.paper);
      expect(vars["--eo-wax"]).toBe(palette.wax);
      expect(Object.values(vars).every((v) => typeof v === "string" && v.length > 0)).toBe(true);
    }
  });
});
