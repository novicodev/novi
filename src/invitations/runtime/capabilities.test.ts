import { describe, expect, it } from "vitest";
import {
  SHARED_RUNTIME_V1_CAPABILITY_CONTRACTS,
  resolveSharedRuntimeCapabilityResolution,
  validatePersistedSharedRuntimeCapabilities,
} from "./capabilities";
import type { RuntimeFacts } from "./runtimeFacts";
import { RUNTIME_CAPABILITIES } from "./types";

function facts(overrides: Partial<RuntimeFacts> = {}): RuntimeFacts {
  return {
    event: {
      name: { value: "XV de Ana", source: "event.name" },
      slug: { value: "ana-xv", source: "event.slug" },
      type: { value: "xv", source: "form_answers.type" },
    },
    protagonists: { presence: "present", value: "Ana", sources: ["form_answers.xvDisplayName"] },
    hosts: { presence: "absent", reason: "not-provided" },
    approvedMessage: { presence: "absent", reason: "not-provided" },
    moments: { presence: "present", value: [], sources: [] },
    reservedColors: { presence: "absent", reason: "not-provided" },
    mapsCandidates: { presence: "present", value: [], sources: [] },
    rsvpCandidate: { presence: "present", value: { channel: "whatsapp", contact: "+57 300 123 4567" }, sources: ["form_answers.xvRsvpPhone"] },
    music: { presence: "present", value: { requested: true, eligible: true }, sources: ["form_answers.xvWantsMusic"] },
    ...overrides,
  };
}

describe("Shared Runtime capability resolution", () => {
  it("keeps a complete closed contract for every registered capability", () => {
    expect(Object.keys(SHARED_RUNTIME_V1_CAPABILITY_CONTRACTS).sort()).toEqual([...RUNTIME_CAPABILITIES].sort());
    expect(Object.values(SHARED_RUNTIME_V1_CAPABILITY_CONTRACTS).every((contract) => contract.fallback === "omit")).toBe(true);
  });

  it("activates only v1 capabilities with a snapshot or explicit request-scoped source", () => {
    const result = resolveSharedRuntimeCapabilityResolution({
      release: { implementationKey: "shared-runtime", version: 1 },
      projectGrants: ["noviRsvp", "guestManagement", "music"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })),
      runtimeFacts: facts(),
      countdownEnabled: true,
    });

    expect(result.capabilities).toEqual(["countdown", "guest-personalization"]);
    expect(result.omitted).toEqual(expect.arrayContaining([
      { capability: "music", reason: "missing-payload", fallback: "omit" },
      { capability: "rsvp-whatsapp", reason: "ineligible", fallback: "omit" },
      { capability: "venue-map", reason: "missing-payload", fallback: "omit" },
    ]));
  });

  it("omits ineligible behavior and fails closed for an unknown release", () => {
    const ineligible = resolveSharedRuntimeCapabilityResolution({
      release: { implementationKey: "shared-runtime", version: 1 },
      projectGrants: [],
      runtimeFacts: facts({ mapsCandidates: { presence: "absent", reason: "not-provided" } }),
      countdownEnabled: false,
    });
    expect(ineligible.capabilities).toEqual(["rsvp-whatsapp"]);
    expect(ineligible.omitted.every((item) => item.reason === "ineligible")).toBe(true);

    const unknownRelease = resolveSharedRuntimeCapabilityResolution({
      release: { implementationKey: "shared-runtime", version: 2 },
      projectGrants: ["noviRsvp", "guestManagement"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })),
      runtimeFacts: facts(),
      countdownEnabled: true,
    });
    expect(unknownRelease.capabilities).toEqual([]);
    expect(unknownRelease.omitted.every((item) => item.reason === "unsupported-release")).toBe(true);
  });

  it("fails closed when package and project grants select incompatible RSVP channels", () => {
    const result = resolveSharedRuntimeCapabilityResolution({
      release: { implementationKey: "shared-runtime", version: 1 },
      projectGrants: [{ entitlement: "whatsappRsvp", source: "manual-grant" }, { entitlement: "noviRsvp", source: "addon" }],
      runtimeFacts: facts(),
      countdownEnabled: false,
    });

    expect(result.capabilities).not.toContain("rsvp-whatsapp");
    expect(result.entitlementIssues).toContainEqual({
      reason: "incompatible-entitlements",
      entitlements: ["whatsappRsvp", "noviRsvp"],
    });
  });

  it("activates WhatsApp RSVP only with its entitlement and a normalized payload", () => {
    const enabled = resolveSharedRuntimeCapabilityResolution({
      release: { implementationKey: "shared-runtime", version: 1 },
      projectGrants: ["whatsappRsvp"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })),
      runtimeFacts: facts(),
      countdownEnabled: false,
    });
    expect(enabled.capabilities).toEqual(["rsvp-whatsapp"]);
    expect(enabled.rsvp).toEqual({
      channel: "whatsapp",
      phone: "573001234567",
      message: "Quiero confirmar mi asistencia a XV de Ana.",
    });

    const missingPayload = resolveSharedRuntimeCapabilityResolution({
      release: { implementationKey: "shared-runtime", version: 1 },
      projectGrants: ["whatsappRsvp"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })),
      runtimeFacts: facts({
        rsvpCandidate: {
          presence: "present",
          value: { channel: "whatsapp", contact: "123456" },
          sources: ["form_answers.xvRsvpPhone"],
        },
      }),
      countdownEnabled: false,
    });
    expect(missingPayload.capabilities).not.toContain("rsvp-whatsapp");
    expect(missingPayload.rsvp).toBeNull();
    expect(missingPayload.omitted).toContainEqual({
      capability: "rsvp-whatsapp",
      reason: "missing-payload",
      fallback: "omit",
    });
  });

  it("rejects persisted v1 behavior without a payload contract and accepts executable contracts", () => {
    expect(validatePersistedSharedRuntimeCapabilities({
      release: { implementationKey: "shared-runtime", version: 1 },
      layoutKey: "portrait-ceremony",
      capabilities: ["countdown", "guest-personalization"],
    })).toEqual([]);
    expect(validatePersistedSharedRuntimeCapabilities({
      release: { implementationKey: "shared-runtime", version: 1 },
      layoutKey: "portrait-ceremony",
      capabilities: ["music", "venue-map"],
    })).toEqual(expect.arrayContaining([
      expect.objectContaining({ capability: "music", reason: "missing-payload" }),
      expect.objectContaining({ capability: "venue-map", reason: "missing-payload" }),
    ]));
  });
});
