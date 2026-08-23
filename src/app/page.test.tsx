import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage, { metadata } from "./page";

/**
 * Landing shell behavior (public-landing R1/R6).
 * The root div carries the `.landing` token scope (R2 contract), sections
 * expose data-reveal for the shared Reveal primitive, and the hero claim
 * stays verbatim. Styling utilities remain implementation detail.
 */

function renderText(): string {
  // Visible-text view: markup-independent so inline accents (e.g. the
  // serif-italic span PR2 adds around "algo especial") can't hide drift.
  return renderToStaticMarkup(<LandingPage />).replace(/<[^>]+>/g, "");
}

function countOccurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("landing shell renders inside the scoped root (R1/R2)", () => {
  const html = () => renderToStaticMarkup(<LandingPage />);

  it("root div carries the .landing token scope", () => {
    expect(html()).toContain('class="landing');
  });

  it("root div keeps ONLY the .landing scope (no overflow-x-hidden)", () => {
    // Scroll-container contract: overflow-x:hidden would make overflow-y
    // COMPUTE to auto on this wrapper (per CSS spec), turning it into a
    // potential internal scroll container on top of the document scroll.
    // The hero collage clips its own rotated minis, so the wrapper-level
    // clip is unnecessary — assert the wrapper stays plain `.landing`.
    const rootClass = html().match(/<div class="([^"]*)"/)?.[1] ?? "";
    expect(rootClass).toContain("landing");
    expect(rootClass).not.toContain("overflow-x-hidden");
  });

  it("renders the NOVI wordmark", () => {
    expect(html()).toContain(">NOVI<");
  });

  it("shows the verbatim hero claim", () => {
    expect(renderText()).toContain(
      "Tu evento merece algo especial desde el principio."
    );
  });

  it("keeps the kicker static copy present", () => {
    expect(renderText()).toContain("la marca permanece");
  });

  it("marks every section with data-reveal (>=4 sections)", () => {
    expect(countOccurrences(html(), "data-reveal")).toBeGreaterThanOrEqual(4);
  });
});

describe("static metadata overrides root for / (R1)", () => {
  it("exports es_ES openGraph metadata", () => {
    expect(metadata.openGraph?.locale).toBe("es_ES");
  });

  it("declares its own title and description", () => {
    expect(typeof metadata.title).toBe("string");
    expect((metadata.title as string).length).toBeGreaterThan(0);
    expect(typeof metadata.description).toBe("string");
    expect((metadata.description as string).length).toBeGreaterThan(0);
  });
});
