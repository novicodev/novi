import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage, { metadata } from "./page";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { COMMERCIAL_ADDONS, formatAddonPrice } from "@/lib/commercial/addons";

describe("commercial landing catalog and pricing", () => {
  const html = renderToStaticMarkup(<LandingPage />);
  it("shows one design per event first and opens each design's own demo", () => {
    const slides = [...html.matchAll(/<a[^>]*data-pos[^>]*>/g)].map(([tag]) => tag.match(/href="([^"]+)"/)?.[1]);
    expect(slides).toHaveLength(5);
    expect(slides[0]).toBe(availablePortfolioDemos[0].demoRoute);
    expect(slides[1]).toBe("/invitaciones?evento=boda");
    expect(new Set(slides).size).toBe(5);
    expect(html).toContain(availablePortfolioDemos[0].thumbnail.replaceAll("/", "%2F"));
    expect(html).toContain("Ver demo");
    expect(html).not.toContain("Primera Comunión");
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
