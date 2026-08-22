import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { HeroCollage } from "./HeroCollage";

/**
 * HeroCollage behavior (public-landing R4).
 * Asserts the verbatim claim with its serif-italic accent on "algo especial"
 * and the two crossfade layers the CSS keyframes target. Styling utilities
 * (grid fractions, rotations, breakpoints) remain implementation detail —
 * visual timing is covered by the manual pass in task 4.1.
 */
function text(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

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
});
