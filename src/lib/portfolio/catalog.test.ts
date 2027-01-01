import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  availablePortfolioDemos,
  designCode,
  designLabel,
  selectionLabel,
  storedSelectionLabel,
  variantCode,
  getPortfolioFamily,
  portfolioFamilies,
  portfolioFamilySlugs,
  portfolioVariantSlugs,
  previewPortfolioDemos,
} from "./catalog";

const expectedFamilies = [
  ["jardin-encantado", "Jardín verde", "bosque-luminoso", ["Bosque luminoso", "Atardecer"]],
  ["vino-editorial", "Moño rosa", "vino-tipografico", ["Moño de satén"]],
  ["cielo-de-ensueno", "Azul lavanda", "luna-violeta", ["Luna violeta", "Noche estrellada", "Azul etéreo"]],
  ["tierra-editorial", "Neutro moderno", "tinta-y-piedra", ["Tinta y piedra"]],
  ["rosa-ceremonial", "Rosa floral", "tul-floral", ["Tul floral", "Retrato suave", "Ornamental"]],
  ["xv-romantico", "XV romántico", "jardin-floral", ["Jardín floral"]],
  ["ritual-dorado", "Azul y dorado", "azul-ceremonial", ["Azul ceremonial"]],
  ["cielo-floral", "Cielo floral", "cielo-luminoso", ["Cielo luminoso"]],
  ["luz-de-gracia", "Luz de Gracia", "arco-eucaristico", ["Arco eucarístico"]],
  ["cuento-de-hadas", "Cuento de hadas", "castillo", ["Castillo"]],
  ["hilo-azul", "Hilo azul", "bordado", ["Bordado"]],
  ["vitral", "Vitral", "vidriera", ["Vidriera"]],
  ["jardin-de-papel", "Jardín de papel", "recorte", ["Recorte"]],
  ["dalia-coral", "Dalia coral", "flor-gigante", ["Flor gigante"]],
  ["olivo", "Olivo", "papeleria", ["Papelería"]],
  ["noche-encantada", "Noche encantada", "medianoche", ["Medianoche"]],
  ["azahar", "Azahar", "tallada", ["Tallada"]],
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
    expect(variantSlugs).toHaveLength(22);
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
      "cuento-de-hadas",
      "jardin-encantado",
      "vino-editorial",
      "cielo-de-ensueno",
      "rosa-ceremonial",
      "cielo-floral",
      "hilo-azul",
      "vitral",
      "jardin-de-papel",
      "dalia-coral",
      "olivo",
      "noche-encantada",
      "azahar",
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
    expect(getPortfolioFamily("vino-editorial")?.name).toBe("Moño rosa");
    expect(getPortfolioFamily("bosque-luminoso")).toBeUndefined();
    expect(getPortfolioFamily("noche-de-gala")).toBeUndefined();
    expect(getPortfolioFamily("unknown")).toBeUndefined();
  });
});

describe("public design numbering", () => {
  it("gives every family a unique two-digit number", () => {
    const numbers = portfolioFamilies.map(({ number }) => number);
    expect(numbers.every((number) => /^\d{2}$/.test(number))).toBe(true);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("keeps the published numbers stable", () => {
    expect(Object.fromEntries(portfolioFamilies.map(({ slug, number }) => [slug, number]))).toEqual({
      "jardin-encantado": "01", "vino-editorial": "02", "cielo-de-ensueno": "03", "tierra-editorial": "04",
      "rosa-ceremonial": "05", "xv-romantico": "06", "ritual-dorado": "07", "cielo-floral": "08", "luz-de-gracia": "09", "cuento-de-hadas": "10",
      // 11 belongs to the made-to-order wedding.
      "hilo-azul": "12", "vitral": "13", "jardin-de-papel": "14", "dalia-coral": "15", "olivo": "16", "noche-encantada": "17", "azahar": "18",
    });
  });

  it("formats design, variant and selection labels", () => {
    const family = getPortfolioFamily("jardin-encantado")!;
    const atardecer = family.variants.find(({ slug }) => slug === "atardecer")!;
    expect(designCode(family)).toBe("N°01");
    expect(designLabel(family)).toBe("N°01 Jardín verde");
    expect(variantCode(family, "bosque-luminoso")).toBe("01-A");
    expect(variantCode(family, "atardecer")).toBe("01-B");
    expect(selectionLabel(family, atardecer)).toBe("N°01 Jardín verde · 01-B Atardecer");
  });

  it("falls back to stored names for designs that left the catalog", () => {
    expect(storedSelectionLabel({ id: "retired", name: "Antiguo" }, { id: "x", name: "Clásico" })).toBe("Antiguo · Clásico");
    expect(storedSelectionLabel({ id: "cielo-floral", name: "Cielo floral" }, { id: "cielo-luminoso", name: "Cielo luminoso" }))
      .toBe("N°08 Cielo floral · 08-A Cielo luminoso");
  });
});
