/** Canonical authorization: base invitation plus explicit persisted grants. */

export const CONTENT_INPUT_IDS = [
  "hosts",
  "dress_code",
  "gifts",
  "photos",
  "logo",
] as const;

export type ContentInputId = (typeof CONTENT_INPUT_IDS)[number];

/**
 * Closed authorization vocabulary. Membership does not approve an addon for
 * sale or prove that a runtime payload or primitive is executable.
 */
export const COMMERCIAL_ENTITLEMENT_IDS = [
  "whatsappRsvp",
  "noviRsvp",
  "guestManagement",
  "music",
  "gallery",
  "envelopeMotion",
  "giftRegistry",
] as const;

export type CommercialEntitlementId = (typeof COMMERCIAL_ENTITLEMENT_IDS)[number];
export const COMMERCIAL_ENTITLEMENT_LABELS: Record<CommercialEntitlementId, string> = {
  whatsappRsvp: "Confirmación por WhatsApp", noviRsvp: "RSVP Novi", guestManagement: "Gestión de invitados",
  music: "Música", gallery: "Galería", envelopeMotion: "Animación de sobre", giftRegistry: "Lista de regalos",
};

export const COMMERCIAL_BEHAVIOR_CAPABILITY_IDS = [
  "rsvp-whatsapp",
  "rsvp-novi",
  "guest-management",
  "guest-personalization",
  "music",
  "gallery",
  "envelope-motion",
  "gift-registry",
] as const;

export type CommercialBehaviorCapabilityId =
  (typeof COMMERCIAL_BEHAVIOR_CAPABILITY_IDS)[number];

/**
 * `rsvp` is retained only to read historical package rows and onboarding
 * fixtures. It is not a commercial entitlement and cannot activate runtime
 * behavior by itself.
 */
export const LEGACY_ONBOARDING_CAPABILITY_IDS = ["rsvp"] as const;

/**
 * Closed onboarding vocabulary. Historical package arrays are readable data
 * only and never enter this resolver.
 */
export const ONBOARDING_CAPABILITY_IDS = [
  "rsvp",
  "hosts",
  "dress_code",
  "gifts",
  "photos",
  "logo",
  "whatsappRsvp",
  "noviRsvp",
  "guestManagement",
  "music",
  "gallery",
  "envelopeMotion",
  "giftRegistry",
] as const;

export type OnboardingCapabilityId = (typeof ONBOARDING_CAPABILITY_IDS)[number];

export type ProjectEntitlementGrant = {
  entitlement: string;
  source: "addon" | "manual-grant";
};

export type EntitlementSource = "base" | ProjectEntitlementGrant["source"];

export type CommercialEntitlementIssue =
  | { reason: "unknown-project-grant"; value: string }
  | {
      reason: "incompatible-entitlements";
      entitlements: readonly [CommercialEntitlementId, CommercialEntitlementId];
    }
  | {
      reason: "missing-required-entitlement";
      entitlement: CommercialEntitlementId;
      required: CommercialEntitlementId;
    };

export type ResolvedCommercialAccess = {
  entitlements: CommercialEntitlementId[];
  behaviorCapabilities: CommercialBehaviorCapabilityId[];
  onboardingCapabilities: OnboardingCapabilityId[];
  provenance: Partial<Record<CommercialEntitlementId, EntitlementSource[]>>;
  issues: CommercialEntitlementIssue[];
};

type EntitlementContract = {
  behaviorCapabilities: readonly CommercialBehaviorCapabilityId[];
  onboardingCapabilities: readonly OnboardingCapabilityId[];
  requires?: CommercialEntitlementId;
};

export const COMMERCIAL_ENTITLEMENT_CATALOG: Readonly<
  Record<CommercialEntitlementId, EntitlementContract>
> = {
  whatsappRsvp: {
    behaviorCapabilities: ["rsvp-whatsapp"],
    onboardingCapabilities: ["rsvp", "whatsappRsvp"],
  },
  noviRsvp: {
    behaviorCapabilities: ["rsvp-novi"],
    onboardingCapabilities: ["rsvp", "noviRsvp"],
  },
  guestManagement: {
    behaviorCapabilities: ["guest-management", "guest-personalization"],
    onboardingCapabilities: ["guestManagement"],
    requires: "noviRsvp",
  },
  music: {
    behaviorCapabilities: ["music"],
    onboardingCapabilities: ["music"],
  },
  gallery: {
    behaviorCapabilities: ["gallery"],
    onboardingCapabilities: ["photos", "gallery"],
  },
  envelopeMotion: {
    behaviorCapabilities: ["envelope-motion"],
    onboardingCapabilities: ["envelopeMotion"],
  },
  giftRegistry: {
    behaviorCapabilities: ["gift-registry"],
    onboardingCapabilities: ["giftRegistry"],
  },
};

const entitlements = new Set<string>(COMMERCIAL_ENTITLEMENT_IDS);
export const baseCapabilities = [...CONTENT_INPUT_IDS, "whatsappRsvp"] as const;

function isCommercialEntitlementId(value: string): value is CommercialEntitlementId {
  return entitlements.has(value);
}

function orderedEntitlements(values: ReadonlySet<CommercialEntitlementId>) {
  return COMMERCIAL_ENTITLEMENT_IDS.filter((entitlement) => values.has(entitlement));
}

function uniqueSources(values: readonly EntitlementSource[]): EntitlementSource[] {
  return [...new Set(values)];
}

/**
 * Resolves the base invitation plus explicit per-project grants. Package rows
 * and requested addons are never permission sources. Invalid IDs, incompatible RSVP channels and unmet dependencies are
 * omitted from the effective entitlement set.
 */
export function resolveCommercialAccess(input: {
  projectGrants?: readonly ProjectEntitlementGrant[];
}): ResolvedCommercialAccess {
  const active = new Set<CommercialEntitlementId>();
  const content = new Set<OnboardingCapabilityId>(baseCapabilities.filter((id) => id !== "whatsappRsvp"));
  const provenance: Partial<Record<CommercialEntitlementId, EntitlementSource[]>> = {};
  const issues: CommercialEntitlementIssue[] = [];

  const addEntitlement = (entitlement: CommercialEntitlementId, source: EntitlementSource) => {
    active.add(entitlement);
    provenance[entitlement] = uniqueSources([...(provenance[entitlement] ?? []), source]);
  };

  addEntitlement("whatsappRsvp", "base");

  for (const grant of input.projectGrants ?? []) {
    if (isCommercialEntitlementId(grant.entitlement)) {
      addEntitlement(grant.entitlement, grant.source);
    } else {
      issues.push({ reason: "unknown-project-grant", value: grant.entitlement });
    }
  }

  const explicitWhatsApp = (input.projectGrants ?? []).some((grant) => grant.entitlement === "whatsappRsvp");
  if (active.has("noviRsvp")) {
    active.delete("whatsappRsvp");
    delete provenance.whatsappRsvp;
    if (explicitWhatsApp) {
      active.delete("noviRsvp");
      delete provenance.noviRsvp;
      issues.push({ reason: "incompatible-entitlements", entitlements: ["whatsappRsvp", "noviRsvp"] });
    }
  }

  for (const entitlement of [...active]) {
    const required = COMMERCIAL_ENTITLEMENT_CATALOG[entitlement].requires;
    if (required && !active.has(required)) {
      active.delete(entitlement);
      delete provenance[entitlement];
      issues.push({
        reason: "missing-required-entitlement",
        entitlement,
        required,
      });
    }
  }

  const resolvedEntitlements = orderedEntitlements(active);
  const behavior = new Set<CommercialBehaviorCapabilityId>();
  const onboarding = new Set<OnboardingCapabilityId>(content);

  for (const entitlement of resolvedEntitlements) {
    const contract = COMMERCIAL_ENTITLEMENT_CATALOG[entitlement];
    contract.behaviorCapabilities.forEach((capability) => behavior.add(capability));
    contract.onboardingCapabilities.forEach((capability) => onboarding.add(capability));
  }

  return {
    entitlements: resolvedEntitlements,
    behaviorCapabilities: COMMERCIAL_BEHAVIOR_CAPABILITY_IDS.filter((capability) => behavior.has(capability)),
    onboardingCapabilities: ONBOARDING_CAPABILITY_IDS.filter((capability) => onboarding.has(capability)),
    provenance,
    issues,
  };
}
