import type { RuntimeFacts } from "./runtimeFacts";
import { isSharedRuntimeCapabilitySupportedByLayout } from "./layouts/catalog";
import type { InvitationRsvp, RuntimeCapability, SharedRuntimeLayoutKey } from "./types";
import { resolveWhatsAppRsvpPayload } from "./whatsappRsvp";
import {
  resolveCommercialAccess,
  type CommercialEntitlementIssue,
  type ProjectEntitlementGrant,
} from "@/lib/commercial/entitlements";

export type RuntimeCapabilityFallback = "omit";

type RuntimeCapabilityContract = {
  payload: "snapshot" | "request-scoped" | "unavailable";
  fallback: RuntimeCapabilityFallback;
};

/**
 * Closed contract for shared-runtime@1. Adding a capability requires an
 * explicit payload source and fallback here, in addition to layout support.
 */
export const SHARED_RUNTIME_V1_CAPABILITY_CONTRACTS: Readonly<
  Record<RuntimeCapability, RuntimeCapabilityContract>
> = {
  countdown: { payload: "snapshot", fallback: "omit" },
  "guest-personalization": { payload: "request-scoped", fallback: "omit" },
  music: { payload: "unavailable", fallback: "omit" },
  "rsvp-whatsapp": { payload: "snapshot", fallback: "omit" },
  "venue-map": { payload: "unavailable", fallback: "omit" },
};

export type RuntimeCapabilityOmission = {
  capability: RuntimeCapability;
  reason: "ineligible" | "missing-payload" | "unsupported-release" | "unsupported-layout";
  fallback: RuntimeCapabilityFallback;
};

export type SharedRuntimeCapabilityResolution = {
  capabilities: RuntimeCapability[];
  omitted: RuntimeCapabilityOmission[];
  entitlementIssues: CommercialEntitlementIssue[];
  rsvp: InvitationRsvp | null;
};

function present(fact: { presence: string } | undefined): boolean {
  return fact?.presence === "present";
}

/**
 * Server-owned capability resolution. Product entitlements and private facts
 * may nominate behavior, but v1 persists only behavior whose payload is safe
 * in its fixed public document. Guest personalization is intentionally the
 * sole request-scoped exception; its token is validated by the public loader.
 */
export function resolveSharedRuntimeCapabilityResolution(input: {
  release: { implementationKey: string; version: number };
  packageCapabilities: readonly string[];
  projectGrants?: readonly ProjectEntitlementGrant[];
  runtimeFacts: RuntimeFacts;
  countdownEnabled: boolean;
}): SharedRuntimeCapabilityResolution {
  const omitted: RuntimeCapabilityOmission[] = [];
  const capabilities: RuntimeCapability[] = [];
  const commercial = resolveCommercialAccess({
    packageCapabilities: input.packageCapabilities,
    projectGrants: input.projectGrants,
  });
  const entitlement = new Set(commercial.entitlements);
  const isV1 = input.release.implementationKey === "shared-runtime" && input.release.version === 1;
  const rsvp = resolveWhatsAppRsvpPayload({
    candidate: input.runtimeFacts.rsvpCandidate,
    eventName: input.runtimeFacts.event.name.value,
  });

  const consider = (
    capability: RuntimeCapability,
    eligible: boolean,
    payloadReady: boolean,
  ) => {
    const contract = SHARED_RUNTIME_V1_CAPABILITY_CONTRACTS[capability];
    if (!isV1) {
      omitted.push({ capability, reason: "unsupported-release", fallback: contract.fallback });
    } else if (!eligible) {
      omitted.push({ capability, reason: "ineligible", fallback: contract.fallback });
    } else if (contract.payload === "unavailable" || !payloadReady) {
      omitted.push({ capability, reason: "missing-payload", fallback: contract.fallback });
    } else {
      capabilities.push(capability);
    }
  };

  consider("countdown", input.countdownEnabled, true);
  consider("guest-personalization", entitlement.has("guestManagement"), true);
  const musicEligible = input.runtimeFacts.music?.presence === "present" && input.runtimeFacts.music.value.eligible;
  consider("music", entitlement.has("music") && musicEligible, false);
  consider("rsvp-whatsapp", entitlement.has("whatsappRsvp") && present(input.runtimeFacts.rsvpCandidate), rsvp !== null);
  consider("venue-map", present(input.runtimeFacts.mapsCandidates), false);

  return {
    capabilities,
    omitted,
    entitlementIssues: commercial.issues,
    rsvp: capabilities.includes("rsvp-whatsapp") ? rsvp : null,
  };
}

/** Validates the part of the invariant visible in a persisted v1 document. */
export function validatePersistedSharedRuntimeCapabilities(input: {
  release: { implementationKey: string; version: number };
  layoutKey: SharedRuntimeLayoutKey;
  capabilities: readonly RuntimeCapability[];
}): RuntimeCapabilityOmission[] {
  const issues: RuntimeCapabilityOmission[] = [];
  for (const capability of input.capabilities) {
    const contract = SHARED_RUNTIME_V1_CAPABILITY_CONTRACTS[capability];
    if (input.release.implementationKey !== "shared-runtime" || input.release.version !== 1) {
      issues.push({ capability, reason: "unsupported-release", fallback: contract.fallback });
    } else if (contract.payload === "unavailable") {
      issues.push({ capability, reason: "missing-payload", fallback: contract.fallback });
    } else if (!isSharedRuntimeCapabilitySupportedByLayout({ layoutKey: input.layoutKey, capability })) {
      issues.push({ capability, reason: "unsupported-layout", fallback: contract.fallback });
    }
  }
  return issues;
}
