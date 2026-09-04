export const CATALOG_LEVELS = ["primitive", "pattern", "composition"] as const;
export type CatalogLevel = (typeof CATALOG_LEVELS)[number];

export const CATALOG_STATUSES = [
  "stable",
  "candidate",
  "reference",
  "deprecated",
] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export const CATALOG_AVAILABILITY = ["importable", "study-only"] as const;
export type CatalogAvailability = (typeof CATALOG_AVAILABILITY)[number];

/**
 * Data-only discovery metadata. Exact component props and exports remain
 * authoritative in the listed source files so this catalog does not become a
 * second API reference or pull implementation code into admin surfaces.
 */
export type InvitationCatalogEntry = {
  id: string;
  name: string;
  level: CatalogLevel;
  status: CatalogStatus;
  availability: CatalogAvailability;
  category: string;
  purpose: string;
  visualEffect: string;
  sourcePaths: readonly string[];
  relevantInputs: readonly string[];
  assetRequirements: readonly string[];
  idealUse: readonly string[];
  avoidWhen: readonly string[];
  responsiveNotes: readonly string[];
  accessibilityNotes: readonly string[];
  implementationNotes: readonly string[];
};
