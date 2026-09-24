import { describe, expect, it } from "vitest";
import {
  COMMERCIAL_ENTITLEMENT_CATALOG,
  COMMERCIAL_ENTITLEMENT_IDS,
  CONTENT_INPUT_IDS,
  resolveCommercialAccess,
} from "./entitlements";

const invitationPackage = [
  "rsvp",
  "hosts",
  "dress_code",
  "gifts",
  "photos",
  "music",
  "logo",
  "whatsappRsvp",
];

const confirmationsPackage = [
  "rsvp",
  "hosts",
  "dress_code",
  "gifts",
  "photos",
  "music",
  "logo",
  "noviRsvp",
  "guestManagement",
  "giftRegistry",
];

describe("commercial entitlement resolution", () => {
  it("keeps content inputs outside the commercial entitlement vocabulary", () => {
    const entitlementIds = new Set<string>(COMMERCIAL_ENTITLEMENT_IDS);
    expect(CONTENT_INPUT_IDS.filter((id) => entitlementIds.has(id))).toEqual([]);
    expect(Object.keys(COMMERCIAL_ENTITLEMENT_CATALOG).sort()).toEqual(
      [...COMMERCIAL_ENTITLEMENT_IDS].sort(),
    );
  });

  it("resolves the current invitation package into explicit behavior entitlements", () => {
    const result = resolveCommercialAccess({ packageCapabilities: invitationPackage });

    expect(result.entitlements).toEqual(["whatsappRsvp", "music"]);
    expect(result.behaviorCapabilities).toEqual(["rsvp-whatsapp", "music"]);
    expect(result.onboardingCapabilities).toEqual([
      "rsvp",
      "hosts",
      "dress_code",
      "gifts",
      "photos",
      "logo",
      "whatsappRsvp",
      "music",
    ]);
    expect(result.issues).toEqual([]);
  });

  it("resolves the confirmations package without treating its content as entitlements", () => {
    const result = resolveCommercialAccess({ packageCapabilities: confirmationsPackage });

    expect(result.entitlements).toEqual([
      "noviRsvp",
      "guestManagement",
      "music",
      "giftRegistry",
    ]);
    expect(result.behaviorCapabilities).toEqual([
      "rsvp-novi",
      "guest-management",
      "guest-personalization",
      "music",
      "gift-registry",
    ]);
    expect(result.provenance.guestManagement).toEqual(["package"]);
    expect(result.issues).toEqual([]);
  });

  it("adds a project addon without mutating the package or exposing financial data", () => {
    const packageCapabilities = [...invitationPackage];
    const result = resolveCommercialAccess({
      packageCapabilities,
      projectGrants: [{ entitlement: "gallery", source: "addon" }],
    });

    expect(packageCapabilities).toEqual(invitationPackage);
    expect(result.entitlements).toEqual(["whatsappRsvp", "music", "gallery"]);
    expect(result.provenance.gallery).toEqual(["addon"]);
    expect(result).not.toHaveProperty("price");
    expect(result).not.toHaveProperty("amount");
  });

  it("fails closed for unknown IDs and mutually exclusive RSVP channels", () => {
    const result = resolveCommercialAccess({
      packageCapabilities: ["whatsappRsvp", "unknown-package-value"],
      projectGrants: [
        { entitlement: "noviRsvp", source: "addon" },
        { entitlement: "unknown-addon", source: "manual-grant" },
      ],
    });

    expect(result.entitlements).toEqual([]);
    expect(result.behaviorCapabilities).toEqual([]);
    expect(result.onboardingCapabilities).toEqual([]);
    expect(result.issues).toEqual(expect.arrayContaining([
      { reason: "unknown-package-capability", value: "unknown-package-value" },
      { reason: "unknown-project-grant", value: "unknown-addon" },
      {
        reason: "incompatible-entitlements",
        entitlements: ["whatsappRsvp", "noviRsvp"],
      },
    ]));
  });

  it("omits guest management unless Novi RSVP is also entitled", () => {
    const result = resolveCommercialAccess({ packageCapabilities: ["guestManagement"] });

    expect(result.entitlements).toEqual([]);
    expect(result.issues).toContainEqual({
      reason: "missing-required-entitlement",
      entitlement: "guestManagement",
      required: "noviRsvp",
    });
  });
});
