import { getPortfolioFamily, type PortfolioCollection } from "@/lib/portfolio/catalog";
import { addonSelectionTotal, COMMERCIAL_ADDONS, CommercialAddonSelectionSchema, type CommercialAddonId } from "./addons";

/** Confirmed Novi base product price. Independent of historical packages. */
export const BASE_INVITATION = {
  id: "base-invitation",
  name: "Invitación base",
  price: 59900,
  currency: "COP",
} as const;

/** Same base product; only its price changes with the design's collection. */
export const COLLECTION_BASE_PRICES: Record<PortfolioCollection, number> = { "en-movimiento": 79900 };

/** Base line of a design. Without a design, or with a classic one, it is the general price. */
export function baseInvitation(designId: string | null | undefined) {
  const collection = designId ? getPortfolioFamily(designId)?.collection : undefined;
  return { ...BASE_INVITATION, price: collection ? COLLECTION_BASE_PRICES[collection] : BASE_INVITATION.price };
}

/** Shared immutable evidence for request quotes and confirmed orders. */
export function commercialPriceEvidence(designId: string | null | undefined, addons: readonly CommercialAddonId[]) {
  const selected = CommercialAddonSelectionSchema.parse(addons);
  return {
    base: baseInvitation(designId),
    addons: COMMERCIAL_ADDONS.filter((addon) => selected.includes(addon.id))
      .map(({ id, name, price, currency }) => ({ id, name, price, currency })),
    currency: BASE_INVITATION.currency,
    total: invitationSelectionPrice(designId, selected).total,
  };
}

/** Public catalog amount; does not change an order's agreed-price snapshot. */
export function invitationSelectionPrice(designId: string | null | undefined, addons: readonly CommercialAddonId[]) {
  const base = baseInvitation(designId).price, extras = addonSelectionTotal(addons);
  return { base, extras, total: base + extras, currency: BASE_INVITATION.currency };
}
