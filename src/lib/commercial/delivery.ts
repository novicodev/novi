import { z } from "zod";
import { productionManifestForSelection } from "@/invitations/runtime/productionSettings";
import { COMMERCIAL_ENTITLEMENT_CATALOG } from "./entitlements";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ADDONS, CommercialAddonSelectionSchema, type CommercialAddonId } from "./addons";

export const DeliverySchema = z.discriminatedUnion("destination", [
  z.object({ destination: z.literal("novi"), release: z.object({ implementationKey: z.string().min(1), version: z.number().int().positive() }).strict() }).strict(),
  z.object({ destination: z.literal("astro"), availabilityEvidence: z.string().trim().min(20).max(1000).optional() }).strict(),
]);
export type CommercialDelivery = z.infer<typeof DeliverySchema>;

export function publicAddonIds(design: string, variant: string): CommercialAddonId[] {
  const family = getPortfolioFamily(design);
  if (!family || family.requestEnabled === false) return [];
  const manifest = productionManifestForSelection(design, variant);
  if (!manifest) return [];
  return COMMERCIAL_ADDONS.filter((addon) => addon.entitlements.flatMap((entitlement) => COMMERCIAL_ENTITLEMENT_CATALOG[entitlement].behaviorCapabilities).every((capability) =>
    (manifest.supportedCapabilities as readonly string[]).includes(capability))).map((addon) => addon.id);
}

export function assertPublicAddonSelection(design: string, variant: string, addons: readonly CommercialAddonId[]) {
  const selected = CommercialAddonSelectionSchema.parse(addons);
  if (getPortfolioFamily(design)?.requestEnabled === false || selected.some((id) => !publicAddonIds(design, variant).includes(id))) {
    throw new Error("Servicios no disponibles para este diseño y variante");
  }
}

export function deliverySelectionError(design: string, variant: string, addons: readonly CommercialAddonId[], delivery: CommercialDelivery): string | null {
  const family = getPortfolioFamily(design);
  if (!family || family.requestEnabled === false || !family.variants.some((item) => item.slug === variant)) return "Diseño o variante no disponible para confirmar";
  if (delivery.destination === "astro") {
    return addons.length && !delivery.availabilityEvidence ? "Confirma y documenta la disponibilidad de todos los extras para esta entrega Astro" : null;
  }
  const manifest = productionManifestForSelection(design, variant, delivery.release);
  if (!manifest) return "No hay una receta Novi compatible con el diseño, variante y release seleccionados";
  return addons.some((id) => !publicAddonIds(design, variant).includes(id)) ? "La release Novi no ejecuta los extras seleccionados" : null;
}
