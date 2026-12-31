import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ADDONS } from "./addons";

/** Extras a buyer can ask for with this design. Asking is not a promise: Novi confirms each one with the order. */
export function offeredAddons(familySlug: string) {
  const unavailable = getPortfolioFamily(familySlug)?.unavailableAddons ?? [];
  return COMMERCIAL_ADDONS.filter(({ id }) => !unavailable.includes(id));
}

/** Current request eligibility only; production support is resolved separately. */
export function designEligibilityError(familySlug: string, variantSlug: string | null | undefined, eventType?: string): string | null {
  const family = getPortfolioFamily(familySlug);
  if (!family || family.requestEnabled === false || family.requestEventTypes.length === 0) {
    return "Este diseño no está disponible para nuevas solicitudes. Elige otro diseño.";
  }
  if (variantSlug != null && !family.variants.some((variant) => variant.slug === variantSlug)) {
    return "La variante no pertenece a esta familia";
  }
  if (eventType !== undefined && !family.requestEventTypes.some((type) => type === eventType)) {
    return "Este diseño no está disponible para el tipo de evento. Revisa el evento o elige otro diseño.";
  }
  return null;
}
