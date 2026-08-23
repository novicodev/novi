import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Wordmark } from "./Wordmark";

/**
 * Wordmark behavior (public-landing R5 — "Wordmark spaced caps" scenario).
 * Server-rendered markup assertions: text content and element kinds are the
 * spec contract; styling utilities are implementation detail.
 */
describe("Wordmark (R5)", () => {
  it('renders the masthead text exactly as "NOVI"', () => {
    const html = renderToStaticMarkup(<Wordmark />);
    expect(html).toContain(">NOVI<");
  });

  it("ships no icon — the mark is text-only", () => {
    const html = renderToStaticMarkup(<Wordmark />);
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("<img");
  });
});
