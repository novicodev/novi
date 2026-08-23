import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage from "./page";

/**
 * PR2 integration: HeroCollage + GalleryGrid are mounted between the
 * Wordmark header and the PR3 placeholders (StorySteps / ClosingCta).
 * Content assertions for the claim live in HeroCollage.test.tsx; here
 * we only check the components are wired into the page at all.
 */
describe("landing page — PR2 wiring", () => {
  const html = () => renderToStaticMarkup(<LandingPage />);

  it("mounts the HeroCollage (crossfade layers present)", () => {
    expect(html()).toContain("hero-layer-a");
    expect(html()).toContain("hero-layer-b");
  });

  it("mounts the GalleryGrid (12-col irregular grid present)", () => {
    expect(html()).toContain("grid-cols-12");
  });
});
