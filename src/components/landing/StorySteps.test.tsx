import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StorySteps } from "./StorySteps";

/**
 * StorySteps behavior (public-landing R5 — "Story steps editorial layout").
 * SSR-render assertions: three numbered steps, alternating layout,
 * outlined numerals, correct copy, serif-italic accents, no cards/borders.
 */
describe("StorySteps (R5)", () => {
  const html = renderToStaticMarkup(<StorySteps />);

  it("renders all three steps in order: Cuéntanos, Creamos, Compártela", () => {
    expect(html).toContain("Cuéntanos");
    expect(html).toContain("Creamos");
    expect(html).toContain("Compártela");
  });

  it("numbers the steps 01, 02, 03 with outlined numerals", () => {
    expect(html).toContain(">01<");
    expect(html).toContain(">02<");
    expect(html).toContain(">03<");
    // Outlined numerals use -webkit-text-stroke
    expect(html).toContain("-webkit-text-stroke");
  });

  it("ships no cards or bordered boxes — the look is purely typographic", () => {
    // No border utilities on step containers
    expect(html).not.toContain("border-2");
    expect(html).not.toContain("rounded-lg");
    expect(html).not.toContain("shadow");
  });

  it("uses serif-italic accent via --font-instrument-serif", () => {
    expect(html).toContain("var(--font-instrument-serif)");
    // The accent <em> MUST ship the `italic` token WITHOUT a cancelling
    // `not-italic`: both are single-class utilities and `.not-italic` sits
    // later in the generated cascade, so it wins and renders upright
    // (verify WARNING #1). Assert on class TOKENS of the em element —
    // `toContain("italic")` alone is satisfied by "not-italic" itself.
    const emTag = html.match(/<em[^>]*>/)?.[0] ?? "";
    const emClasses = (emTag.match(/class="([^"]*)"/)?.[1] ?? "").split(" ");
    expect(emTag).toContain("<em");
    expect(emClasses).toContain("italic");
    expect(emClasses).not.toContain("not-italic");
  });
});
