import { describe, expect, it } from "vitest";
import { buildOrderSnapshot, OrderScopeSchema, paymentToStart } from "./order";
import { BASE_INVITATION } from "./pricing";
import { COMMERCIAL_ADDONS } from "./addons";

const scope = { eventName: "XV Alma", catalogDesignId: "cielo-floral", variantSlug: "cielo-luminoso", delivery: { destination: "astro", availabilityEvidence: "Synthetic fixture: every selected extra confirmed for this delivery." }, confirmedAddonIds: [] } as const;
describe("confirmed commercial scope", () => {
  it("accepts base without extra confirmation and snapshots canonical amounts", () => {
    const snapshot = buildOrderSnapshot({ ...scope, confirmedAddonIds: [] });
    expect(snapshot).toMatchObject({ basePrice: BASE_INVITATION.price, addons: [], calculatedTotal: 59900, agreedTotal: 59900, adjustmentReason: null, currency: "COP", payment: { mode: "full", amount: 59900 } });
  });
  it("keeps itemized catalog evidence separate from a negotiated total", () => {
    const snapshot = buildOrderSnapshot({ ...scope, confirmedAddonIds: ["novi-rsvp", "animated-envelope"], agreedTotal: 99900, adjustmentReason: "Convenio comercial", paymentMode: "half" });
    expect(snapshot.calculatedTotal).toBe(109700);
    expect(snapshot.agreedTotal).toBe(99900);
    expect(snapshot.payment.amount).toBe(49950);
    expect(snapshot.addons.map(({ price }) => price)).toEqual([19900, 29900]);
    expect(snapshot.design).toEqual({ id: "cielo-floral", name: "Cielo floral" });
    const original = COMMERCIAL_ADDONS[3].price;
    try {
      COMMERCIAL_ADDONS[3].price = original + 100;
      expect(snapshot.addons[1].price).toBe(original);
    } finally { COMMERCIAL_ADDONS[3].price = original; }
  });
  it("requires a reason and validates integers, design, addon IDs and custom threshold", () => {
    for (const changes of [{ agreedTotal: 50000 }, { agreedTotal: -1 }, { agreedTotal: NaN }, { catalogDesignId: "unknown" }, { confirmedAddonIds: ["music", "music"] }, { confirmedAddonIds: ["giftRegistry"] }, { paymentMode: "custom" }, { paymentMode: "custom", customDeposit: 59901 }, { paymentMode: "custom", customDeposit: 1.5 }]) {
      expect(OrderScopeSchema.safeParse({ ...scope, ...changes }).success).toBe(false);
    }
  });
  it("rounds half payments up to one peso and permits an explicit custom amount", () => {
    expect(paymentToStart(99901, "half")).toBe(49951);
    expect(buildOrderSnapshot({ ...scope, confirmedAddonIds: [], paymentMode: "custom", customDeposit: 20000 }).payment).toEqual({ mode: "custom", amount: 20000 });
  });
});
