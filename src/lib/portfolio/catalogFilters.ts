import type { PortfolioEventType, PortfolioFamily } from "./catalog";
import type { CatalogLine } from "./collections";

/** Ordered editorial categories; these do not enable requests or releases. */
export const catalogEventCategories = [
  { id: "xv", label: "XV años", short: "XV", linkLabel: "Ver diseños de XV" },
  { id: "boda", label: "Bodas", short: "Boda", linkLabel: "Ver diseños de boda" },
  { id: "cumpleanos", label: "Cumpleaños", short: "Cumpleaños", linkLabel: "Ver diseños de cumpleaños" },
  { id: "first-communion", label: "Primera Comunión", short: "Primera Comunión", linkLabel: "Ver diseños de Primera Comunión" },
] as const satisfies readonly { id: PortfolioEventType; label: string; short: string; linkLabel: string }[];

export type CatalogEventType = (typeof catalogEventCategories)[number]["id"];

/** Unknown, empty or repeated query values resolve to none: the catalog then opens on its first celebration. */
export function parseCatalogEventType(value: string | string[] | undefined): CatalogEventType | undefined {
  return catalogEventCategories.find(({ id }) => id === value)?.id;
}

/** Address of the catalog with a celebration, and optionally a line, already chosen. */
export function catalogHref(eventType: PortfolioEventType, line?: CatalogLine) {
  return `/invitaciones?evento=${eventType}${line ? `&linea=${line}` : ""}`;
}

export function filterCatalogFamilies(families: readonly PortfolioFamily[], eventType?: CatalogEventType) {
  return families.filter((family) => !eventType || family.catalogEventType === eventType);
}

export function visibleCatalogCategories(families: readonly Pick<PortfolioFamily, "catalogEventType">[]) {
  return catalogEventCategories.filter(({ id }) => families.some((family) => family.catalogEventType === id));
}
