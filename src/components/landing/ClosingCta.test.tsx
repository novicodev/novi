import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ClosingCta } from "./ClosingCta";

/**
 * ClosingCta behavior (public-landing R5 — "Closing CTA targets admin events").
 * SSR-render assertions: CTA link targets /admin/events, label copy is
 * "Crear mi invitación", closing line present, monochrome palette only.
 */
describe("ClosingCta (R5)", () => {
  const html = renderToStaticMarkup(<ClosingCta />);

  it('links to /admin/events with label "Crear mi invitación"', () => {
    expect(html).toContain('href="/admin/events"');
    expect(html).toContain("Crear mi invitación");
  });

  it("includes a closing line", () => {
    expect(html).toContain("La marca permanece, los eventos cambian.");
  });

  it("uses monochrome landing vars only — no accent colors", () => {
    // Uses ink/ivory for the pill
    expect(html).toContain("var(--ink)");
    expect(html).toContain("var(--ivory)");
    // No accent colors
    expect(html).not.toContain("#FF3EA5");
    expect(html).not.toContain("#FF7A1A");
  });
});
