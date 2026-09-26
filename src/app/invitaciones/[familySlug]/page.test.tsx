import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { portfolioFamilySlugs } from "@/lib/portfolio/catalog";
import PortfolioFamilyPage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

describe("portfolio family route", () => {
  it("reserves a Next route for every approved family", async () => {
    expect(dynamicParams).toBe(false);
    expect(generateStaticParams()).toEqual(portfolioFamilySlugs.map((familySlug) => ({ familySlug })));
    for (const familySlug of portfolioFamilySlugs) {
      const params = Promise.resolve({ familySlug });
      const html = renderToStaticMarkup(await PortfolioFamilyPage({ params }));
      expect(html).toContain("/invitaciones");
      expect(html).toContain(`/request?design=${familySlug}`);
      expect(html).not.toContain("Ver demo completa");
      expect((await generateMetadata({ params })).alternates).toEqual({
        canonical: `/invitaciones/${familySlug}`,
      });
    }
  });

  it("does not generate a family root for an unknown slug", () => {
    expect(generateStaticParams()).not.toContainEqual({ familySlug: "noche-de-gala" });
    expect(generateStaticParams()).not.toContainEqual({ familySlug: "unknown" });
  });
});
