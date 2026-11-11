import { describe, expect, it } from "vitest";
import { buildOrderSnapshot, OrderScopeSchema } from "./order";
import { designEligibilityError } from "./eligibility";

const scope = { eventName: "Synthetic Astro", catalogDesignId: "vino-editorial", confirmedAddonIds: [] as [], delivery: { destination: "astro" } } as const;
describe("manual Astro commercial confirmation", () => {
  it.each([{ confirmedAddonIds: [] }, { confirmedAddonIds: ["music", "photo-gallery"] }])("accepts no agreed variant or availability evidence with $confirmedAddonIds", ({ confirmedAddonIds }) => {
    const snapshot = buildOrderSnapshot({ ...scope, confirmedAddonIds: confirmedAddonIds as ("music" | "photo-gallery")[] });
    expect(snapshot.variant).toBeNull();
    expect(snapshot.delivery).toEqual({ destination: "astro" });
  });
  it("preserves an explicit variant and historical availability evidence", () => {
    const delivery = { destination: "astro", availabilityEvidence: "Historical reviewed availability for this exact delivery." } as const;
    expect(buildOrderSnapshot({ ...scope, variantSlug: "vino-tipografico", delivery })).toMatchObject({ variant: { id: "vino-tipografico" }, delivery });
  });
  it("rejects foreign and empty variants, disabled designs and incompatible events", () => {
    for (const changes of [{ variantSlug: "atardecer" }, { variantSlug: "" }, { catalogDesignId: "luz-de-gracia" }]) {
      expect(OrderScopeSchema.safeParse({ ...scope, ...changes }).success).toBe(false);
    }
    expect(designEligibilityError("vino-editorial", undefined, "boda")).not.toBeNull();
  });
  it("keeps Novi strict about variant, release and executable addons", () => {
    const novi = { ...scope, catalogDesignId: "rosa-ceremonial", delivery: { destination: "novi", release: { implementationKey: "rosa-ceremonial", version: 1 } } };
    for (const changes of [{}, { variantSlug: null }, { variantSlug: "retrato-suave" },
      { variantSlug: "tul-floral", confirmedAddonIds: ["music"] }, { variantSlug: "tul-floral", delivery: { destination: "novi" } }]) {
      expect(OrderScopeSchema.safeParse({ ...novi, ...changes }).success).toBe(false);
    }
  });
});
