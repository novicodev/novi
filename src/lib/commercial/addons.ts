import { z } from "zod";
import type { CommercialEntitlementId, ProjectEntitlementGrant } from "./entitlements";

/** Approved products, independent of the internal entitlement vocabulary. */
export const COMMERCIAL_ADDON_IDS = ["music", "photo-gallery", "animated-envelope", "novi-rsvp"] as const;
export type CommercialAddonId = (typeof COMMERCIAL_ADDON_IDS)[number];

export const COMMERCIAL_ADDONS: readonly {
  id: CommercialAddonId;
  label: string;
  name: string;
  shortDescription: string;
  price: number;
  currency: "COP";
  entitlements: readonly CommercialEntitlementId[];
  /** A curated public reference, omitted until a valid demo is available. */
  demoUrl?: string;
}[] = [
  { id: "music", label: "Música", name: "Música", shortDescription: "Una canción para acompañar tu invitación.", price: 9900, currency: "COP", entitlements: ["music"] },
  { id: "photo-gallery", label: "Galería de fotos", name: "Galería de fotos", shortDescription: "Más fotografías para compartir tu historia.", price: 14900, currency: "COP", entitlements: ["gallery"] },
  { id: "animated-envelope", label: "Sobre animado", name: "Sobre animado", shortDescription: "Una apertura animada para recibir a tus invitados.", price: 19900, currency: "COP", entitlements: ["envelopeMotion"] },
  { id: "novi-rsvp", label: "RSVP Novi / gestión de invitados", name: "Gestión de invitados", shortDescription: "Controla cupos y confirmaciones desde Novi, en lugar de recibirlas una por una en WhatsApp.", price: 29900, currency: "COP", entitlements: ["noviRsvp", "guestManagement"] },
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

/** Reconstruct amounts from trusted metadata, never from a client-supplied price. */
export function addonSelectionTotal(ids: readonly CommercialAddonId[]): number {
  const selected = CommercialAddonSelectionSchema.parse(ids);
  return COMMERCIAL_ADDONS.filter((addon) => selected.includes(addon.id))
    .reduce((total, addon) => total + addon.price, 0);
}

export function formatAddonPrice(price: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency", currency: "COP", maximumFractionDigits: 0,
  }).format(price).replace(/\s/g, "");
}
