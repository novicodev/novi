import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { getPortfolioFamily, portfolioFamilies, portfolioFamilySlugs } from "@/lib/portfolio/catalog";
import PortfolioFamilyPage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

describe("portfolio family route", () => {
  it("renders a shareable detail page from the approved family catalog", async () => {
    expect(dynamicParams).toBe(false);
    expect(generateStaticParams()).toEqual(portfolioFamilySlugs.map((familySlug) => ({ familySlug })));

    for (const family of portfolioFamilies) {
      const params = Promise.resolve({ familySlug: family.slug });
      const html = renderToStaticMarkup(await PortfolioFamilyPage({ params }));
      const selectedVariant = family.variants.find(({ slug }) => slug === family.primaryVariant);
      expect(selectedVariant).toBeDefined();
      expect(html).toContain('href="/invitaciones"');
      expect(html).toContain(family.name);
      expect(html).toContain(family.description);
      expect(html).toContain(selectedVariant!.name);
      expect(html).toContain(selectedVariant!.thumbnail);
      for (const tag of family.tags) expect(html).toContain(tag);
      expect(html).toContain("El diseño base es independiente del paquete");
      expect(html).toContain(`href="${family.demoRoute}"`);
      expect(html).toContain(`/request?design=${family.slug}`);
      expect(html).toContain('aria-label="Acciones del diseño"');
      expect(html).toContain("focus-visible:outline");
      expect(html).toContain("pb-[calc(8rem+env(safe-area-inset-bottom))]");

      const metadata = await generateMetadata({ params });
      expect(metadata.metadataBase).toEqual(new URL("https://novi.com.co"));
      expect(metadata.title).toBe(`${family.name} — Novi`);
      expect(metadata.description).toBe(family.description);
      expect(metadata.alternates).toEqual({ canonical: family.familyRoute });
      expect(metadata.openGraph).toMatchObject({
        title: `${family.name} — Invitación digital Novi`,
        description: family.description,
        url: family.familyRoute,
        locale: "es_ES",
        type: "website",
      });
      expect(metadata.openGraph?.images).toEqual([
        { url: selectedVariant!.thumbnail, alt: selectedVariant!.alt },
      ]);
    }
  });

  it("returns not found for a slug outside the closed catalog", async () => {
    const params = Promise.resolve({ familySlug: "noche-de-gala" });
    expect(getPortfolioFamily("noche-de-gala")).toBeUndefined();
    expect(generateStaticParams()).not.toContainEqual({ familySlug: "noche-de-gala" });
    await expect(PortfolioFamilyPage({ params })).rejects.toThrow();
    expect(await generateMetadata({ params })).toEqual({});
  });
});
