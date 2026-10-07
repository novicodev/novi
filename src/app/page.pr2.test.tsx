import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LandingPage, { metadata } from "./page";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { BASE_INVITATION } from "@/lib/commercial/pricing";
import { COMMERCIAL_ADDONS, formatAddonPrice } from "@/lib/commercial/addons";

describe("commercial landing catalog and pricing", () => {
  const html = renderToStaticMarkup(<LandingPage />);
  it("features three available designs with demo and design detail links", () => {
    for (const design of availablePortfolioDemos.slice(0, 3)) {
      expect(html).toContain(`href="${design.demoRoute}"`);
      expect(html).toContain(`href="${design.familyRoute}"`);
      expect(html).toContain(design.thumbnail.replaceAll("/", "%2F"));
    }
    for (const design of availablePortfolioDemos.slice(3)) {
      expect(html).not.toContain(`href="${design.demoRoute}"`);
    }
  });
  it("uses canonical prices in visible copy and metadata", () => {
    expect(html).toContain(formatAddonPrice(BASE_INVITATION.price));
    expect(metadata.description).toContain(formatAddonPrice(BASE_INVITATION.price));
    for (const addon of COMMERCIAL_ADDONS) {
      expect(html).toContain(addon.name);
      expect(html).toContain(formatAddonPrice(addon.price));
    }
  });
});
