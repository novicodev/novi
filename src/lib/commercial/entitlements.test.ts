import { describe, expect, it } from "vitest";
import { resolveCommercialAccess, CONTENT_INPUT_IDS, COMMERCIAL_ENTITLEMENT_IDS } from "./entitlements";

describe("commercial permissions", () => {
  it("keeps content separate from paid permissions", () => {
    expect(CONTENT_INPUT_IDS.filter((id) => (COMMERCIAL_ENTITLEMENT_IDS as readonly string[]).includes(id))).toEqual([]);
  });
  it("does not authorize from package capabilities even in a legacy payload", () => {
    expect(resolveCommercialAccess({ packageCapabilities: ["music", "noviRsvp"] } as never).entitlements).toEqual(["whatsappRsvp"]);
  });
  it("requires Novi RSVP for guest management", () => {
    const resolved = resolveCommercialAccess({ projectGrants: [{ entitlement: "guestManagement", source: "manual-grant" }] });
    expect(resolved.entitlements).toEqual(["whatsappRsvp"]);
    expect(resolved.issues).toContainEqual({ reason: "missing-required-entitlement", entitlement: "guestManagement", required: "noviRsvp" });
  });
});
