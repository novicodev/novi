import { describe, expect, it } from "vitest";
import { COMMERCIAL_ADDONS, addonSelectionTotal, formatAddonPrice, CommercialAddonSelectionSchema, grantsForConfirmedAddons } from "./addons";
import { resolveCommercialAccess } from "./entitlements";

describe("approved commercial addons", () => {
  it("offers only the four approved products", () => {
    expect(COMMERCIAL_ADDONS.map((addon) => addon.id)).toEqual(["music", "photo-gallery", "animated-envelope", "novi-rsvp"]);
    for (const id of ["giftRegistry", "whatsappRsvp", "guestManagement", "palette", "typography", "hero-variant"]) {
      expect(CommercialAddonSelectionSchema.safeParse([id]).success).toBe(false);
    }
  });

  it("calculates COP extras from validated IDs", () => {
    expect(addonSelectionTotal([])).toBe(0);
    expect(addonSelectionTotal(["music", "animated-envelope"])).toBe(29800);
    expect(addonSelectionTotal(["music", "photo-gallery", "animated-envelope", "novi-rsvp"])).toBe(74600);
    expect(formatAddonPrice(9900)).toBe("$9.900");
    expect(() => addonSelectionTotal(["music", "music"])).toThrow();
  });

  it("rejects duplicate products", () => {
    expect(CommercialAddonSelectionSchema.safeParse(["music", "music"]).success).toBe(false);
  });

  it("maps confirmed RSVP product to both required grants", () => {
    const grants = grantsForConfirmedAddons(["novi-rsvp"]);
    expect(grants).toEqual([
      { entitlement: "noviRsvp", source: "addon" },
      { entitlement: "guestManagement", source: "addon" },
    ]);
    const access = resolveCommercialAccess({ projectGrants: grants });
    expect(access.issues).toEqual([]);
    expect(access.entitlements).toEqual(["noviRsvp", "guestManagement"]);
  });

  it("keeps explicit grants independent of the product allowlist", () => {
    const access = resolveCommercialAccess({ projectGrants: [
      ...grantsForConfirmedAddons(["photo-gallery"]),
      { entitlement: "giftRegistry", source: "manual-grant" },
    ] });
    expect(access.entitlements).toEqual(["whatsappRsvp", "gallery", "giftRegistry"]);
  });
});
