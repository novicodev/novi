import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  availablePortfolioDemos,
  getPortfolioFamily,
  portfolioFamilies,
  portfolioFamilySlugs,
  portfolioVariantSlugs,
  previewPortfolioDemos,
} from "./catalog";

const expectedFamilies = [
  ["jardin-encantado", "Jardín verde", "bosque-luminoso", ["Bosque luminoso", "Atardecer"]],
  ["vino-editorial", "Vino moderno", "vino-tipografico", ["Vino tipográfico"]],
  ["cielo-de-ensueno", "Azul lavanda", "luna-violeta", ["Luna violeta", "Noche estrellada", "Azul etéreo"]],
  ["tierra-editorial", "Neutro moderno", "tinta-y-piedra", ["Tinta y piedra"]],
  ["rosa-ceremonial", "Rosa floral", "tul-floral", ["Tul floral", "Retrato suave", "Ornamental"]],
  ["xv-romantico", "XV romántico", "jardin-floral", ["Jardín floral"]],
  ["ritual-dorado", "Azul y dorado", "azul-ceremonial", ["Azul ceremonial"]],
  ["cielo-floral", "Cielo floral", "cielo-luminoso", ["Cielo luminoso"]],
  ["luz-de-gracia", "Luz de Gracia", "arco-eucaristico", ["Arco eucarístico"]],
] as const;

describe("portfolio family catalog", () => {
  it("keeps the approved families and the second reusable release", () => {
    expect(portfolioFamilies.map(({ slug, name, primaryVariant, variants }) => [
      slug,
      name,
      primaryVariant,
      variants.map((variant) => variant.name),
    ])).toEqual(expectedFamilies);
    expect(portfolioFamilySlugs).toEqual(expectedFamilies.map(([slug]) => slug));
  });

  it("keeps family and variant slugs unique and variants nested", () => {
    const familySlugs = portfolioFamilies.map(({ slug }) => slug);
    const variantSlugs = portfolioFamilies.flatMap(({ variants }) => (
      variants.map(({ slug }) => slug)
    ));

    expect(new Set(familySlugs).size).toBe(familySlugs.length);
    expect(new Set(variantSlugs).size).toBe(variantSlugs.length);
    expect(variantSlugs).toHaveLength(14);
    expect(portfolioVariantSlugs).toEqual(variantSlugs);
    expect(portfolioFamilies.every(({ primaryVariant, variants }) => (
      variants.some(({ slug }) => slug === primaryVariant)
    ))).toBe(true);
    expect(portfolioFamilies.every(({ slug, familyRoute, demoRoute }) => (
      familyRoute === `/invitaciones/${slug}`
      && demoRoute === `/invitaciones/${slug}/demo`
    ))).toBe(true);
    expect(portfolioFamilies.every((family) => (
      family.description.length > 0
      && family.tags.length > 0
      && family.tags.length <= 3
      && family.thumbnail.length > 0
      && family.alt.length > 0
      && family.variants.every((variant) => (
        variant.thumbnail.length > 0 && variant.alt.length > 0
      ))
    ))).toBe(true);
  });

  it("represents exactly five secondary thumbnail finishes with real assets", () => {
    const secondaryVariants = portfolioFamilies.flatMap(({ primaryVariant, variants }) => (
      variants.filter(({ slug }) => slug !== primaryVariant)
    ));

    expect(secondaryVariants.map(({ slug }) => slug)).toEqual([
      "atardecer",
      "noche-estrellada",
      "azul-etereo",
      "retrato-suave",
      "ornamental",
    ]);
    expect(secondaryVariants).toHaveLength(5);
    for (const variant of secondaryVariants) {
      expect(existsSync(resolve(process.cwd(), "public", variant.thumbnail.slice(1)))).toBe(true);
    }
  });

  it("uses finished thumbnails for every currently available demo", () => {
    expect(availablePortfolioDemos.map(({ slug }) => slug)).toEqual([
      "jardin-encantado",
      "rosa-ceremonial",
      "cielo-floral",
      "vino-editorial",
      "cielo-de-ensueno",
    ]);

    for (const family of availablePortfolioDemos) {
      expect(family.thumbnail).toBe(`/portfolio/${family.slug}.webp`);
      expect(family.variants.find(({ slug }) => slug === family.primaryVariant)?.thumbnail)
        .toBe(family.thumbnail);
      expect(existsSync(resolve(process.cwd(), "public", family.thumbnail.slice(1)))).toBe(true);
    }
  });

  it("keeps the First Communion demo in preparation without a request funnel", () => {
    expect(previewPortfolioDemos.map(({ slug }) => slug)).toEqual(["luz-de-gracia"]);
    const luz = getPortfolioFamily("luz-de-gracia")!;
    expect(luz.readiness).toBe("preparing");
    expect(luz.demoKind).toBe("native");
    expect(luz.requestEnabled).toBe(false);
    expect(luz.requestEventTypes).toEqual([]);
    expect(luz.thumbnail).toBe("/portfolio/luz-de-gracia.webp");
    expect(existsSync(resolve(process.cwd(), "public", luz.thumbnail.slice(1)))).toBe(true);
    expect(availablePortfolioDemos.map(({ slug }) => slug)).not.toContain("luz-de-gracia");
  });

  it("keeps non-P0 families and operational identity outside public data", () => {
    const serialized = JSON.stringify(portfolioFamilies);

    expect(serialized).not.toContain("noche-de-gala");
    expect(serialized).not.toContain("carta-champagne");
    expect(serialized).not.toContain("romance-dorado");
    expect(serialized).not.toContain("origin");
    expect(serialized).not.toContain("deployment");
    expect(serialized).not.toContain("repository");
    expect(serialized).not.toContain("renderer");
  });

  it("resolves only known families, never nested variants", () => {
    expect(getPortfolioFamily("vino-editorial")?.name).toBe("Vino moderno");
    expect(getPortfolioFamily("bosque-luminoso")).toBeUndefined();
    expect(getPortfolioFamily("noche-de-gala")).toBeUndefined();
    expect(getPortfolioFamily("unknown")).toBeUndefined();
  });
});
