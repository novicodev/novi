import { describe, expect, it } from "vitest";
import {
  hasCapability,
  normalizeCapabilities,
  resolveXvRsvpMode,
} from "./capabilities";

describe("onboarding capability projection", () => {
  it("projects package content and entitlements through the commercial catalog", () => {
    expect(normalizeCapabilities([
      "rsvp",
      "hosts",
      "noviRsvp",
      "guestManagement",
      "unknown-value",
    ])).toEqual([
      "rsvp",
      "hosts",
      "noviRsvp",
      "guestManagement",
    ]);
  });

  it("fails closed instead of choosing between incompatible RSVP channels", () => {
    expect(resolveXvRsvpMode(["whatsappRsvp", "noviRsvp"])).toBeNull();
    expect(normalizeCapabilities(["rsvp", "whatsappRsvp", "noviRsvp"])).not.toContain("rsvp");
  });

  it("keeps the historical generic RSVP fallback for old package rows", () => {
    expect(resolveXvRsvpMode(["rsvp"])).toBe("whatsapp");
  });

  it("lets a gallery entitlement expose only its registered onboarding inputs", () => {
    expect(hasCapability(["gallery"], "gallery")).toBe(true);
    expect(hasCapability(["gallery", "photos"], "photos")).toBe(true);
    expect(hasCapability(["gallery"], "music")).toBe(false);
  });
});
