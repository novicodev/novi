import { describe, expect, it } from "vitest";
import { resolveCommercialAccess } from "./entitlements";
import { grantsForConfirmedAddons } from "./addons";

describe("base invitation with explicit grants", () => {
  it("includes principal photo and WhatsApp but no paid addons", () => {
    const access = resolveCommercialAccess({});
    expect(access.onboardingCapabilities).toEqual(expect.arrayContaining(["hosts", "dress_code", "gifts", "photos", "logo", "whatsappRsvp"]));
    expect(access.entitlements).toEqual(["whatsappRsvp"]);
    expect(access.provenance.whatsappRsvp).toEqual(["base"]);
  });
  it("replaces base WhatsApp when Novi RSVP is contracted", () => {
    const access = resolveCommercialAccess({ projectGrants: grantsForConfirmedAddons(["novi-rsvp"]) });
    expect(access.issues).toEqual([]);
    expect(access.entitlements).toEqual(["noviRsvp", "guestManagement"]);
    expect(access.onboardingCapabilities).not.toContain("whatsappRsvp");
  });
  it("rejects explicitly contradictory channels and unknown grants", () => {
    const access = resolveCommercialAccess({ projectGrants: [
      { entitlement: "whatsappRsvp", source: "manual-grant" },
      { entitlement: "noviRsvp", source: "addon" },
      { entitlement: "unknown", source: "manual-grant" },
    ] });
    expect(access.issues).toHaveLength(2);
    expect(access.entitlements).not.toContain("noviRsvp");
  });
});
