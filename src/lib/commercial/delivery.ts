import { designEligibilityError } from "./eligibility";
import { z } from "zod";
import { productionManifestForSelection } from "@/invitations/runtime/productionSettings";
import { COMMERCIAL_ENTITLEMENT_CATALOG } from "./entitlements";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ADDONS, type CommercialAddonId } from "./addons";

export const DeliverySchema = z.discriminatedUnion("destination", [
  z.object({ destination: z.literal("novi"), release: z.object({ implementationKey: z.string().min(1), version: z.number().int().positive() }, { error: "Selecciona una variante con receta Novi compatible" }).strict() }).strict(),
  z.object({ destination: z.literal("astro"), availabilityEvidence: z.string().trim().min(20).max(1000).optional() }).strict(),
]);
export type CommercialDelivery = z.infer<typeof DeliverySchema>;

export function noviAddonIds(design: string, variant: string): CommercialAddonId[] {
  const family = getPortfolioFamily(design);
  if (!family || family.requestEnabled === false) return [];
  const manifest = productionManifestForSelection(design, variant);
  if (!manifest) return [];
  return COMMERCIAL_ADDONS.filter((addon) => addon.entitlements.flatMap((entitlement) => COMMERCIAL_ENTITLEMENT_CATALOG[entitlement].behaviorCapabilities).every((capability) =>
    (manifest.supportedCapabilities as readonly string[]).includes(capability))).map((addon) => addon.id);
}

export function deliverySelectionError(design: string, variant: string | null | undefined, addons: readonly CommercialAddonId[], delivery: CommercialDelivery): string | null {
  const eligibilityError = designEligibilityError(design, variant);
  if (eligibilityError) return eligibilityError;
  if (delivery.destination === "astro") return null;
  if (!variant) return "Selecciona una variante para la producción Novi";
  const manifest = productionManifestForSelection(design, variant, delivery.release);
  if (!manifest) return "No hay una receta Novi compatible con el diseño, variante y release seleccionados";
  return addons.some((id) => !noviAddonIds(design, variant).includes(id)) ? "La release Novi no ejecuta los extras seleccionados" : null;
}
