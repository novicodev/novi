import { z } from "zod";
import type { CommercialEntitlementId, ProjectEntitlementGrant } from "./entitlements";

/** Approved products, independent of the internal entitlement vocabulary. */
export const COMMERCIAL_ADDON_IDS = ["music", "photo-gallery", "animated-envelope", "novi-rsvp"] as const;
export type CommercialAddonId = (typeof COMMERCIAL_ADDON_IDS)[number];

export const COMMERCIAL_ADDONS: readonly {
  id: CommercialAddonId;
  label: string;
  entitlements: readonly CommercialEntitlementId[];
}[] = [
  { id: "music", label: "Música", entitlements: ["music"] },
  { id: "photo-gallery", label: "Galería de fotos", entitlements: ["gallery"] },
  { id: "animated-envelope", label: "Sobre animado", entitlements: ["envelopeMotion"] },
  { id: "novi-rsvp", label: "RSVP Novi / gestión de invitados", entitlements: ["noviRsvp", "guestManagement"] },
];

export const CommercialAddonSelectionSchema = z.array(z.enum(COMMERCIAL_ADDON_IDS))
  .max(COMMERCIAL_ADDON_IDS.length)
  .refine((ids) => new Set(ids).size === ids.length, "No repitas servicios adicionales");

/** Call only after administrative confirmation, never to authorize request intent. */
export function grantsForConfirmedAddons(ids: readonly CommercialAddonId[]): ProjectEntitlementGrant[] {
  const selected = CommercialAddonSelectionSchema.parse(ids);
  return COMMERCIAL_ADDONS.filter((addon) => selected.includes(addon.id))
    .flatMap((addon) => addon.entitlements.map((entitlement) => ({ entitlement, source: "addon" as const })));
}

/** Validates intent without calculating or granting effective access from it. */
export function requestedAddonIssue(ids: readonly CommercialAddonId[], packageEntitlements: readonly CommercialEntitlementId[]): string | null {
  if (ids.includes("novi-rsvp") && packageEntitlements.includes("whatsappRsvp")) {
    return "RSVP Novi no es compatible con la confirmación por WhatsApp del plan solicitado. Elige un plan con RSVP Novi.";
  }
  return null;
}
