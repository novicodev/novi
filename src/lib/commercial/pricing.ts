import { addonSelectionTotal, type CommercialAddonId } from "./addons";

/** Confirmed Novi base product price. Independent of historical packages. */
export const BASE_INVITATION = {
  id: "base-invitation",
  name: "Invitación base",
  price: 59900,
  currency: "COP",
} as const;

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
