import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage, { metadata } from "./page";

/**
 * Landing shell behavior (public-landing R1/R6).
 * The root div carries the `.landing` token scope (R2 contract), content remains visible without JavaScript and the hero explains the product.
 */

function renderText(): string {
  // Visible-text view: markup-independent so inline accents (e.g. the
  // serif-italic span in the hero) can't hide drift.
  return renderToStaticMarkup(<LandingPage />)
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ");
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

  it("renders the Novi logotype", () => {
    expect(html()).toContain('aria-label="Novi"');
  });

  it("shows the verbatim hero claim", () => {
    expect(renderText()).toContain(
      "Tu celebración empieza con la invitación."
    );
  });

  it("renders content without waiting for a reveal script", () => {
    expect(countOccurrences(html(), "data-reveal")).toBe(0);
    expect(html()).toContain('id="preguntas"');
  });
});

describe("static metadata overrides root for / (R1)", () => {
  it("exports es_CO openGraph metadata", () => {
    expect(metadata.openGraph?.locale).toBe("es_CO");
  });

  it("shares the brand image only from its own metadata", () => {
    expect(metadata.openGraph?.images).toEqual(["/brand/og.png"]);
  });

  it("declares its own title and description", () => {
    expect(typeof metadata.title).toBe("string");
    expect((metadata.title as string).length).toBeGreaterThan(0);
    expect(typeof metadata.description).toBe("string");
    expect((metadata.description as string).length).toBeGreaterThan(0);
  });
});
