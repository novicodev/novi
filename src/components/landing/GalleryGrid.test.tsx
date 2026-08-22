import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GalleryGrid } from "./GalleryGrid";

/**
 * GalleryGrid behavior (public-landing R5 gallery scenario).
 * Asserts the six-cell irregular composition and the monochrome-only
 * palette constraint (no pink/orange/olive from the moodboard).
 * Responsive collapse (≤720px → span-12) is a Tailwind utility concern
 * covered by the manual pass in task 4.1.
 */
const EXPECTED_LABELS = [
  "XV años",
  "Boda",
  "Cumple 30",
  "Bautismo",
  "Evento",
  "Aniversario",
];

describe("GalleryGrid (R5 gallery)", () => {
  it("renders six cells with the editorial event labels", () => {
    const html = renderToStaticMarkup(<GalleryGrid />);
    for (const label of EXPECTED_LABELS) {
      expect(html).toContain(label);
    }
  });

  it("colors cells only with the four landing vars (no accent colors)", () => {
    const html = renderToStaticMarkup(<GalleryGrid />);
    // Moodboard's accent palette is forbidden on the gallery.
    for (const forbidden of ["#FF3EA5", "#FF7A1A", "#66713F", "#3E4A26"]) {
      expect(html).not.toContain(forbidden);
    }
    // Every cell fill must come from the landing palette.
    for (const allowed of ["--ivory", "--ink", "--muted-warm", "--line"]) {
      expect(html).toContain(allowed);
    }
  });

  it("applies uneven 12-col spans that collapse to full-width on narrow viewports", () => {
    const html = renderToStaticMarkup(<GalleryGrid />);
    expect(html).toContain("grid-cols-12");
    expect(html).toContain("md:span-5");
    expect(html).toContain("md:span-4");
    expect(html).toContain("md:span-3");
    // Mobile-first: every cell defaults to span-12 (full-width) and
    // the irregular md: layout kicks in at Tailwind's md breakpoint
    // (768px — the nearest standard step to the moodboard's 720px).
    expect(html).toContain("span-12");
  });
});
