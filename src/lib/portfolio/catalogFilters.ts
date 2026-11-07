import type { PortfolioEventType, PortfolioFamily } from "./catalog";

/** Ordered editorial categories; these do not enable requests or releases. */
export const catalogEventCategories = [
  { id: "xv", label: "XV años" },
  { id: "boda", label: "Boda" },
  { id: "cumpleanos", label: "Cumpleaños" },
  { id: "first-communion", label: "Primera Comunión" },
] as const satisfies readonly { id: PortfolioEventType; label: string }[];

export type CatalogEventType = (typeof catalogEventCategories)[number]["id"];

/** Unknown, empty or repeated query values resolve to Todos. */
export function parseCatalogEventType(value: string | string[] | undefined): CatalogEventType | undefined {
  return catalogEventCategories.find(({ id }) => id === value)?.id;
}

export function filterCatalogFamilies(families: readonly PortfolioFamily[], eventType?: CatalogEventType) {
  return families.filter((family) => !eventType || family.catalogEventTypes.includes(eventType));
}

export function visibleCatalogCategories(families: readonly PortfolioFamily[]) {
  return catalogEventCategories.filter(({ id }) => families.some((family) => family.catalogEventTypes.includes(id)));
}
