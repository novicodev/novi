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
  it("links the public landing gallery to the catalog", () => {
    const html = renderToStaticMarkup(<GalleryGrid />);
    expect(html).toContain('href="/invitaciones"');
    expect(html).toContain("Explorar diseños");
  });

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
    // Canonical Tailwind v4 utilities ONLY: the uneven desktop pattern is
    // col-span 5·2rows / 4 / 3 / 3 / 4 / 5. Bare `span-N` is NOT a Tailwind
    // utility — it emits zero CSS while passing string-containment checks,
    // so every cell would collapse to ~1/12 width (verify CRITICAL #1).
    expect(html).toContain("md:col-span-5");
    expect(html).toContain("md:col-span-4");
    expect(html).toContain("md:col-span-3");
    // XV años spans two rows in the irregular desktop composition.
    expect(html).toContain("md:row-span-2");
    // Mobile-first: every cell defaults to col-span-12 (full-width) and
    // the irregular md: layout kicks in at Tailwind's md breakpoint
    // (768px — the nearest standard step to the moodboard's 720px).
    expect(html).toContain("col-span-12");
    // Regression-class guard: no cell ships a bare (variant-prefixed or not)
    // `span-N` utility — assert on class TOKENS, not substrings, so
    // `row-span-*` / `col-span-*` stay legal while `span-*` cannot hide.
    const classTokens = [
      ...html.matchAll(/class="([^"]*)"/g),
    ].flatMap((m) => m[1].split(" "));
    const deadSpanUtilities = classTokens.filter((token) =>
      /^span-\d+$|^span-full$/.test(token.split(":").pop() ?? ""),
    );
    expect(deadSpanUtilities).toEqual([]);
  });
});
