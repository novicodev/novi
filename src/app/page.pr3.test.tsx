import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage from "./page";

/**
 * PR3 integration: full landing section order is
 * Wordmark > HeroCollage > StorySteps > GalleryGrid > ClosingCta (R5).
 * Content assertions for individual components live in their own test
 * files; here we verify the complete page composition.
 */
describe("landing page - PR3 full wiring (R5)", () => {
  const html = () => renderToStaticMarkup(<LandingPage />);

  it("mounts StorySteps with the three editorial steps", () => {
    const out = html();
    expect(out).toContain("Cu\u00e9ntanos");
    expect(out).toContain("Creamos");
    expect(out).toContain("Comp\u00e1rtela");
  });

  it("mounts ClosingCta with the admin events link", () => {
    const out = html();
    expect(out).toContain('href="/admin/events"');
    expect(out).toContain("Crear mi invitaci\u00f3n");
  });

  it("respects the R5 section order: Wordmark > Hero > Steps > Gallery > CTA", () => {
    const out = html();
    const wordmark = out.indexOf(">NOVI<");
    const hero = out.indexOf("hero-layer-a");
    const steps = out.indexOf("Cu\u00e9ntanos");
    const gallery = out.indexOf("grid-cols-12");
    const cta = out.indexOf('href="/admin/events"');
    expect(wordmark).toBeGreaterThan(-1);
    expect(hero).toBeGreaterThan(wordmark);
    expect(steps).toBeGreaterThan(hero);
    expect(gallery).toBeGreaterThan(steps);
    expect(cta).toBeGreaterThan(gallery);
  });
});
