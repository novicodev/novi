import { addonSelectionTotal, COMMERCIAL_ADDONS, CommercialAddonSelectionSchema, type CommercialAddonId } from "./addons";

/** Confirmed Novi base product price. Independent of historical packages. */
export const BASE_INVITATION = {
  id: "base-invitation",
  name: "Invitación base",
  price: 59900,
  currency: "COP",
} as const;

/** Shared immutable evidence for request quotes and confirmed orders. */
export function commercialPriceEvidence(addons: readonly CommercialAddonId[]) {
  const selected = CommercialAddonSelectionSchema.parse(addons);
  return {
    base: { ...BASE_INVITATION },
    addons: COMMERCIAL_ADDONS.filter((addon) => selected.includes(addon.id))
      .map(({ id, name, price, currency }) => ({ id, name, price, currency })),
    currency: BASE_INVITATION.currency,
    total: invitationSelectionPrice(selected).total,
  };
}

/** Public catalog amount; does not change an order's agreed-price snapshot. */
export function invitationSelectionPrice(addons: readonly CommercialAddonId[]) {
  const extras = addonSelectionTotal(addons);
  return {
    base: BASE_INVITATION.price,
    extras,
    total: BASE_INVITATION.price + extras,
    currency: BASE_INVITATION.currency,
  };
}
