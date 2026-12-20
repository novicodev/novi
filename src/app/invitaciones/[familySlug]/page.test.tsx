import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { getPortfolioFamily, portfolioFamilies, portfolioFamilySlugs } from "@/lib/portfolio/catalog";
import PortfolioFamilyPage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

function expectThumbnailSource(html: string, thumbnail: string) {
  const optimizedUrl = `url=${encodeURIComponent(thumbnail)}`;
  expect(html.includes(`src="${thumbnail}"`) || html.includes(optimizedUrl)).toBe(true);
}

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
      expectThumbnailSource(html, selectedVariant!.thumbnail);
      expect(html).not.toContain("Variante seleccionada");
      expect(html).not.toContain("Acabados disponibles");
      expect(html).toContain(`href="${family.demoRoute}"`);
      const requestParams = new URLSearchParams({ family: family.slug, variant: selectedVariant!.slug });
      if (family.requestEventTypes.length === 1) requestParams.set("eventType", family.requestEventTypes[0]);
      if (family.requestEnabled === false) {
        expect(html).toContain("La demo ya está disponible. Las solicitudes para Primera Comunión todavía no están habilitadas");
        expect(html).not.toContain("/configurar?");
        expect(html).not.toContain("Elegir este diseño");
      } else {
        expect(html).toContain("Las opciones para personalizar este diseño se confirman");
        expect(html).toContain(`href="/invitaciones/${family.slug}/configurar?${requestParams.toString().replaceAll("&", "&amp;")}"`);
        expect(html).toContain("Elegir este diseño");
      }
      expect(html).toContain('aria-label="Acciones del diseño"');
      expect(html).toContain("focus-visible:outline");
      expect(html).toContain("pb-[calc(8rem+env(safe-area-inset-bottom))]");

      expect(html).not.toContain("variant-options-heading");

      const metadata = await generateMetadata({ params });
      expect(metadata.metadataBase).toEqual(new URL("https://novi.com.co"));
      expect(metadata.title).toBe(`N°${family.number} ${family.name} — Novi`);
      expect(metadata.description).toBe(family.description);
      expect(metadata.alternates).toEqual({ canonical: family.familyRoute });
      expect(metadata.openGraph).toMatchObject({
        title: `N°${family.number} ${family.name} — Invitación digital Novi`,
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

  it("selects an approved deep-linked variant and updates preview, alt text, and CTA", async () => {
    const family = getPortfolioFamily("cielo-de-ensueno")!;
    const selected = family.variants.find(({ slug }) => slug === "noche-estrellada")!;
    const params = Promise.resolve({ familySlug: family.slug });
    const html = renderToStaticMarkup(await PortfolioFamilyPage({
      params,
      searchParams: Promise.resolve({ variant: selected.slug }),
    }));

    expectThumbnailSource(html, selected.thumbnail);
    expect(html).toContain(`alt="${selected.alt}"`);
    expect(html).toContain(`href="/invitaciones/${family.slug}/configurar?family=${family.slug}&amp;variant=${selected.slug}&amp;eventType=xv"`);
    expect(html).toContain("Vista previa");
  });

  it("falls back to the primary variant for unknown or cross-family variant slugs", async () => {
    const family = getPortfolioFamily("jardin-encantado")!;
    const primary = family.variants.find(({ slug }) => slug === family.primaryVariant)!;
    for (const variant of ["unknown", "vino-tipografico", ["atardecer", "bosque-luminoso"]]) {
      const html = renderToStaticMarkup(await PortfolioFamilyPage({
        params: Promise.resolve({ familySlug: family.slug }),
        searchParams: Promise.resolve({ variant }),
      }));
      expectThumbnailSource(html, primary.thumbnail);
      expect(html).toContain("Vista previa");
      expect(html).toContain(`href="/invitaciones/${family.slug}/configurar?family=${family.slug}&amp;variant=${primary.slug}"`);
    }
  });

  it("never sends First Communion to the unsupported request funnel", async () => {
    const family = getPortfolioFamily("luz-de-gracia")!;
    const html = renderToStaticMarkup(await PortfolioFamilyPage({
      params: Promise.resolve({ familySlug: family.slug }),
    }));
    expect(html).toContain('href="/invitaciones/luz-de-gracia/demo"');
    expect(html).toContain("Las solicitudes para Primera Comunión todavía no están habilitadas");
    expect(html).not.toContain("/configurar");
    expect(html).not.toContain("Elegir este diseño");
  });

  it("returns not found for a slug outside the closed catalog", async () => {
    const params = Promise.resolve({ familySlug: "noche-de-gala" });
    expect(getPortfolioFamily("noche-de-gala")).toBeUndefined();
    expect(generateStaticParams()).not.toContainEqual({ familySlug: "noche-de-gala" });
    await expect(PortfolioFamilyPage({ params })).rejects.toThrow();
    expect(await generateMetadata({ params })).toEqual({});
  });
});
