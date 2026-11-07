import { describe, expect, it } from "vitest";
import { availablePortfolioDemos, getPortfolioFamily, portfolioFamilies, previewPortfolioDemos } from "./catalog";
import { catalogEventCategories, filterCatalogFamilies, parseCatalogEventType, visibleCatalogCategories } from "./catalogFilters";

const visible = [...availablePortfolioDemos, ...previewPortfolioDemos];

describe("catalog celebration classification", () => {
  it("requires explicit, unique supported categories for every family", () => {
    const ids = catalogEventCategories.map(({ id }) => id);
    for (const family of portfolioFamilies) {
      expect(family.catalogEventTypes.length).toBeGreaterThan(0);
      expect(new Set(family.catalogEventTypes).size).toBe(family.catalogEventTypes.length);
      for (const id of family.catalogEventTypes) expect(ids).toContain(id);
    }
    expect(catalogEventCategories.map(({ label }) => label)).toEqual(["XV años", "Boda", "Cumpleaños", "Primera Comunión"]);
  });

  it("preserves the public set and curated order without duplicates", () => {
    expect(filterCatalogFamilies(visible)).toEqual(visible);
    expect(filterCatalogFamilies(visible, "xv")).toEqual(availablePortfolioDemos);
    expect(filterCatalogFamilies(visible, "boda").map(({ slug }) => slug)).toEqual(["jardin-encantado"]);
    expect(filterCatalogFamilies(visible, "cumpleanos")).toEqual([]);
  });

  it("keeps multicategory metadata independent from the editorial label", () => {
    const jardin = getPortfolioFamily("jardin-encantado")!;
    expect(jardin.eventType).toBe("XV años");
    expect(jardin.catalogEventTypes).toEqual(["xv", "boda"]);
    for (const category of catalogEventCategories) {
      expect(filterCatalogFamilies([jardin], category.id).length).toBe(jardin.catalogEventTypes.includes(category.id) ? 1 : 0);
    }
    expect(getPortfolioFamily("tierra-editorial")?.catalogEventTypes).toEqual(["xv", "cumpleanos"]);
  });

  it("shows only categories represented by visible demos, including noncommercial previews", () => {
    expect(visibleCatalogCategories(visible).map(({ id }) => id)).toEqual(["xv", "boda", "first-communion"]);
    expect(visibleCatalogCategories([])).toEqual([]);
    const [luz] = filterCatalogFamilies(visible, "first-communion");
    expect(luz.slug).toBe("luz-de-gracia");
    expect(luz.requestEnabled).toBe(false);
    expect(luz.requestEventTypes).toEqual([]);
  });

  it.each([undefined, "", "otro", "graduacion", "XV", "__proto__", ["xv", "boda"]])("falls back safely for %j", (value) => {
    expect(parseCatalogEventType(value)).toBeUndefined();
  });
  it("accepts supported categories even when they currently have no visible designs", () => {
    for (const { id } of catalogEventCategories) expect(parseCatalogEventType(id)).toBe(id);
  });
});
