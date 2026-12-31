import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage, { metadata } from "./page";
import { landingArt, landingDesigns } from "@/lib/portfolio/landingDesigns";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { COMMERCIAL_ADDONS, formatAddonPrice } from "@/lib/commercial/addons";

describe("commercial landing catalog and pricing", () => {
  const html = renderToStaticMarkup(<LandingPage />);
  it("opens with the designs that move, each with its own demo, name and price", () => {
    const slides = [...html.matchAll(/<a[^>]*data-pos[^>]*>/g)].map(([tag]) => tag.match(/href="([^"]+)"/)?.[1]);
    expect(slides).toEqual(landingDesigns.map(({ demoRoute }) => demoRoute));
    for (const design of landingDesigns) expect(html).toContain(landingArt(design).image.replaceAll("/", "%2F"));
    expect(html).toContain("Jardín de papel</p>");
    expect(html).toContain("XV años · $79.900</p>");
    expect(html).toContain("Ver demo");
    expect(html).not.toContain("Primera Comunión");
  });
  it("leaves every clip for later, so the first screen only loads covers", () => {
    const clips = [...html.matchAll(/<video[^>]*>/g)].map(([tag]) => tag);
    expect(clips).toHaveLength(landingDesigns.length);
    for (const clip of clips) { expect(clip).toContain('preload="none"'); expect(clip).not.toContain("autoPlay"); expect(clip).not.toContain("autoplay"); }
  });
  it("uses canonical prices in visible copy and metadata", () => {
    expect(html).toContain(formatAddonPrice(BASE_INVITATION.price));
    expect(metadata.description).toContain(formatAddonPrice(BASE_INVITATION.price));
    expect(html).toMatch(/invitaciones en movimiento<\/a> empiezan en \$79\.900/);
    for (const addon of COMMERCIAL_ADDONS) {
      expect(html).toContain(addon.name);
      expect(html).toContain(formatAddonPrice(addon.price));
    }
  });
});
