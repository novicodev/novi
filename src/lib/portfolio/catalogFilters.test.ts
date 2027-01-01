import { describe, expect, it } from "vitest";
import { availablePortfolioDemos, getPortfolioFamily, portfolioFamilies, previewPortfolioDemos } from "./catalog";
import { catalogEventCategories, catalogHref, filterCatalogFamilies, parseCatalogEventType, visibleCatalogCategories } from "./catalogFilters";

const visible = [...availablePortfolioDemos, ...previewPortfolioDemos];

describe("catalog celebration classification", () => {
  it("requires exactly one supported primary category for every family", () => {
    const ids = catalogEventCategories.map(({ id }) => id);
    for (const family of portfolioFamilies) {
      expect(ids).toContain(family.catalogEventType);
      expect(family).not.toHaveProperty("catalogEventTypes");
    }
    expect(catalogEventCategories.map(({ label }) => label)).toEqual(["XV años", "Bodas", "Cumpleaños", "Primera Comunión"]);
  });

  it("preserves the public set and curated order within the primary category", () => {
    expect(filterCatalogFamilies(visible)).toEqual(visible);
    expect(filterCatalogFamilies(visible, "xv")).toEqual(availablePortfolioDemos.filter(({ slug }) => !["olivo", "azahar"].includes(slug)));
    expect(filterCatalogFamilies(visible, "boda").map(({ slug }) => slug)).toEqual(["olivo", "azahar"]);
    expect(filterCatalogFamilies(visible, "cumpleanos")).toEqual([]);
    for (const family of portfolioFamilies) {
      for (const { id } of catalogEventCategories) {
        expect(filterCatalogFamilies([family], id)).toEqual(family.catalogEventType === id ? [family] : []);
      }
    }
  });

  it("keeps the primary category independent of commercial adaptations", () => {
    const jardin = getPortfolioFamily("jardin-encantado")!;
    expect(jardin.catalogEventType).toBe("xv");
    expect(jardin.requestEventTypes).toEqual(["xv", "boda"]);
    expect(getPortfolioFamily("tierra-editorial")).toMatchObject({
      catalogEventType: "xv", requestEventTypes: ["xv", "cumpleanos"],
    });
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
  it("writes the address of a celebration and of one of its lines", () => {
    expect(catalogHref("boda")).toBe("/invitaciones?evento=boda");
    expect(catalogHref("xv", "clasicas")).toBe("/invitaciones?evento=xv&linea=clasicas");
  });
  it("accepts supported categories even when they currently have no visible designs", () => {
    for (const { id } of catalogEventCategories) expect(parseCatalogEventType(id)).toBe(id);
  });
});
