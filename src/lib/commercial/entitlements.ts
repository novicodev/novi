/**
 * Package rows still expose a historical `capabilities` array. This module is
 * the single boundary that classifies those IDs instead of letting onboarding
 * or the runtime interpret the mixed array independently.
 */

export const CONTENT_INPUT_IDS = [
  "hosts",
  "dress_code",
  "gifts",
  "photos",
  "logo",
] as const;

export type ContentInputId = (typeof CONTENT_INPUT_IDS)[number];

/**
 * Commercial behavior Novi may sell. An entitlement only grants eligibility;
 * it never proves that a runtime payload or primitive is executable.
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
 * Complete vocabulary accepted from `packages.capabilities`. Content IDs and
 * the legacy RSVP gate are classified, but excluded from entitlement output.
 */
export const PACKAGE_CAPABILITY_IDS = [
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

export type PackageCapabilityId = (typeof PACKAGE_CAPABILITY_IDS)[number];

export type ProjectEntitlementGrant = {
  entitlement: string;
  source: "addon" | "manual-grant";
};

export type EntitlementSource = "package" | ProjectEntitlementGrant["source"];

export type CommercialEntitlementIssue =
  | { reason: "unknown-package-capability"; value: string }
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
  onboardingCapabilities: PackageCapabilityId[];
  provenance: Partial<Record<CommercialEntitlementId, EntitlementSource[]>>;
  issues: CommercialEntitlementIssue[];
};

type EntitlementContract = {
  behaviorCapabilities: readonly CommercialBehaviorCapabilityId[];
  onboardingCapabilities: readonly PackageCapabilityId[];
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

const contentInputs = new Set<string>(CONTENT_INPUT_IDS);
const entitlements = new Set<string>(COMMERCIAL_ENTITLEMENT_IDS);
const legacyOnboarding = new Set<string>(LEGACY_ONBOARDING_CAPABILITY_IDS);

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
 * Resolves package data plus additive per-project grants without mutating the
 * package. Invalid IDs, incompatible RSVP channels and unmet dependencies are
 * omitted from the effective entitlement set.
 */
export function resolveCommercialAccess(input: {
  packageCapabilities: readonly string[];
  projectGrants?: readonly ProjectEntitlementGrant[];
}): ResolvedCommercialAccess {
  const active = new Set<CommercialEntitlementId>();
  const content = new Set<PackageCapabilityId>();
  const provenance: Partial<Record<CommercialEntitlementId, EntitlementSource[]>> = {};
  const issues: CommercialEntitlementIssue[] = [];
  let legacyRsvp = false;

  const addEntitlement = (entitlement: CommercialEntitlementId, source: EntitlementSource) => {
    active.add(entitlement);
    provenance[entitlement] = uniqueSources([...(provenance[entitlement] ?? []), source]);
  };

  for (const capability of input.packageCapabilities) {
    if (contentInputs.has(capability)) {
      content.add(capability as ContentInputId);
    } else if (legacyOnboarding.has(capability)) {
      legacyRsvp = true;
    } else if (isCommercialEntitlementId(capability)) {
      addEntitlement(capability, "package");
    } else {
      issues.push({ reason: "unknown-package-capability", value: capability });
    }
  }

  for (const grant of input.projectGrants ?? []) {
    if (isCommercialEntitlementId(grant.entitlement)) {
      addEntitlement(grant.entitlement, grant.source);
    } else {
      issues.push({ reason: "unknown-project-grant", value: grant.entitlement });
    }
  }

  let incompatibleRsvp = false;
  if (active.has("whatsappRsvp") && active.has("noviRsvp")) {
    incompatibleRsvp = true;
    active.delete("whatsappRsvp");
    active.delete("noviRsvp");
    delete provenance.whatsappRsvp;
    delete provenance.noviRsvp;
    issues.push({
      reason: "incompatible-entitlements",
      entitlements: ["whatsappRsvp", "noviRsvp"],
    });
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
  const onboarding = new Set<PackageCapabilityId>(content);

  for (const entitlement of resolvedEntitlements) {
    const contract = COMMERCIAL_ENTITLEMENT_CATALOG[entitlement];
    contract.behaviorCapabilities.forEach((capability) => behavior.add(capability));
    contract.onboardingCapabilities.forEach((capability) => onboarding.add(capability));
  }

  if (legacyRsvp && !incompatibleRsvp && !active.has("whatsappRsvp") && !active.has("noviRsvp")) {
    onboarding.add("rsvp");
  }

  return {
    entitlements: resolvedEntitlements,
    behaviorCapabilities: COMMERCIAL_BEHAVIOR_CAPABILITY_IDS.filter((capability) => behavior.has(capability)),
    onboardingCapabilities: PACKAGE_CAPABILITY_IDS.filter((capability) => onboarding.has(capability)),
    provenance,
    issues,
  };
}
