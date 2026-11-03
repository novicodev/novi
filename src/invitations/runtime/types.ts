export const RUNTIME_CAPABILITIES = [
  "countdown",
  "guest-personalization",
  "music",
  "rsvp-whatsapp",
  "venue-map",
] as const;

export type RuntimeCapability = (typeof RUNTIME_CAPABILITIES)[number];

export const SHARED_RUNTIME_SCHEMA_VERSION = 1 as const;

export const SHARED_RUNTIME_LAYOUT_KEYS = [
  "portrait-ceremony",
  "garden-editorial",
  "night-editorial",
  "artwork-celebration",
] as const;

export type SharedRuntimeLayoutKey = (typeof SHARED_RUNTIME_LAYOUT_KEYS)[number];

export const SHARED_RUNTIME_DESIGN_PLAN_KEYS = [
  "celebration-portrait",
  "garden-ceremony",
  "night-ceremony",
  "artwork-ceremony",
] as const;

export type SharedRuntimeDesignPlanKey = (typeof SHARED_RUNTIME_DESIGN_PLAN_KEYS)[number];

export const SHARED_RUNTIME_COLOR_PALETTES = [
  "ivory-gold",
  "sage-rose",
  "midnight-lilac",
] as const;

export type SharedRuntimeColorPalette = (typeof SHARED_RUNTIME_COLOR_PALETTES)[number];

export const SHARED_RUNTIME_TYPOGRAPHY_SETS = ["serif-sans", "serif-script"] as const;

export type SharedRuntimeTypographySet = (typeof SHARED_RUNTIME_TYPOGRAPHY_SETS)[number];

export type SharedRuntimeThemeOverrides = {
  background?: string;
  surface?: string;
  text?: string;
  muted?: string;
  primary?: string;
  accent?: string;
};

export type SharedRuntimeThemeTokens = {
  colorPalette: SharedRuntimeColorPalette;
  typography: SharedRuntimeTypographySet;
  overrides?: SharedRuntimeThemeOverrides;
};

/**
 * Fixed slots, not an ordered section list. The future renderer owns the
 * choreography for each layoutKey and cannot execute author-supplied markup.
 */
export type SharedRuntimeVariants =
  | {
      hero: "framed-portrait";
      details: "stacked-cards";
      rsvp: "inline";
    }
  | {
      hero: "full-bleed";
      details: "timeline";
      rsvp: "cta";
    }
  | {
      hero: "editorial-overlay";
      details: "statement";
      rsvp: "cta";
    }
  | {
      hero: "artwork-cover";
      details: "split";
      rsvp: "inline";
    };

/** Private draft reference. This ID is resolved only while publishing. */
export type SharedRuntimeDraftAsset = {
  assetId: string;
  role: "hero" | "gallery" | "decoration";
  alt: string;
};

/** Immutable, public Storage object reference written into a published snapshot. */
export type SharedRuntimePublishedAsset = {
  path: string;
  role: "hero" | "gallery" | "decoration";
  alt: string;
};

type SharedRuntimeDocumentBase = {
  schemaVersion: typeof SHARED_RUNTIME_SCHEMA_VERSION;
  release: { implementationKey: "shared-runtime"; version: 1 };
  provenance: {
    source: "event-form-answers" | "approved-runtime-brief";
    sourceRevision: number;
    capturedAt: string;
    sources: {
      facts: { fingerprint: string };
      brief: { revision: number; fingerprint: string };
      assets: { count: number; fingerprint: string };
    };
  };
  facts: {
    event: {
      slug: string;
      name: string;
      type: "xv" | "wedding" | "birthday" | "other" | "first-communion";
      startsAt: string;
      timeZone: string;
      venue: { name: string; address: string; mapProvider?: "google-maps" | null; placeId?: string | null };
    };
  };
  content: {
    hero: { eyebrow?: string | null; title: string; protagonist: string; venueLabel?: string | null };
    invitation: { heading?: string | null; paragraphs: string[]; signature?: string | null };
    details: Array<{ kind: "dress-code" | "gifts" | "schedule" | "note"; title: string; body: string }>;
    footer?: { hashtag?: string | null; message?: string | null } | null;
  };
  capabilities: RuntimeCapability[];
  /** Server-normalized WhatsApp payload; never carries a guest token or arbitrary URL. */
  rsvp?: InvitationRsvp | null;
  designPreferences: {
    mood: "romantic" | "editorial" | "celebratory";
    density: "airy" | "balanced";
    motion: "none" | "subtle";
  };
  resolvedDesignPlan: { key: SharedRuntimeDesignPlanKey; revision: 1 };
  layoutKey: SharedRuntimeLayoutKey;
  variants: SharedRuntimeVariants;
  themeTokens: SharedRuntimeThemeTokens;
};

export type SharedRuntimeDraftDocument = SharedRuntimeDocumentBase & {
  assets: SharedRuntimeDraftAsset[];
};

export type SharedRuntimePublishedDocument = SharedRuntimeDocumentBase & {
  assets: SharedRuntimePublishedAsset[];
};

/** Backward-compatible name for the authoring (private) Shared Runtime document. */
export type SharedRuntimeDocument = SharedRuntimeDraftDocument;

/**
 * Immutable identity of the code that renders one published invitation.
 *
 * Policy:
 * - a release is resolved by the exact `implementationKey@version` pair;
 * - there is no implicit "latest" fallback;
 * - changing implementation code incompatibly requires a new version;
 * - publishing snapshots the release together with the runtime document.
 */
export type RuntimeRelease = {
  implementationKey: string;
  version: number;
};

/**
 * Immutable presentation values from the invitation configuration. An
 * implementation retains ownership of composition and fallback styling.
 */
export type RuntimeThemeOverrides = {
  background?: string;
  surface?: string;
  text?: string;
  muted?: string;
  primary?: string;
  accent?: string;
  body?: string;
  display?: string;
  script?: string;
};

export type InvitationEvent = {
  slug: string;
  name: string;
  type: string;
  startsAt: string;
  timeZone: string;
  venue: {
    name: string;
    address: string;
    directionsUrl?: string | null;
    mapEmbedUrl?: string | null;
  };
};

export type InvitationContent = {
  hero: {
    eyebrow?: string | null;
    kicker?: string | null;
    title: string;
    protagonist: string;
    venueLabel?: string | null;
  };
  invitation: {
    hostLabel?: string | null;
    hosts?: string | null;
    invitationLine?: string | null;
    heading?: string | null;
    paragraphs: string[];
    signature?: string | null;
  };
  details: Array<{
    id: string;
    title: string;
    body: string;
    colors?: string[];
  }>;
  footer?: {
    hashtag?: string | null;
    message?: string | null;
  } | null;
};

export type InvitationAsset = {
  id: string;
  kind: "hero" | "gallery" | "decoration";
  src: string;
  alt: string;
};

export type InvitationGuest = {
  name: string;
  treatment?: string | null;
};

export type InvitationRsvp = {
  channel: "whatsapp";
  phone: string;
  message: string;
  deadline?: string | null;
};

export type InvitationMusic = {
  src: string;
  title: string;
  artist?: string | null;
};

/** Runtime-facing data only. It deliberately contains no layout/editor state. */
export type InvitationData = {
  release: RuntimeRelease;
  /** Presentation tokens frozen with this draft/public snapshot. */
  theme?: RuntimeThemeOverrides;
  event: InvitationEvent;
  content: InvitationContent;
  assets: InvitationAsset[];
  guest: InvitationGuest | null;
  capabilities: RuntimeCapability[];
  rsvp: InvitationRsvp | null;
  music: InvitationMusic | null;
};

/** Stored in events.published_runtime; guest identity is resolved per request. */
export type PublishedInvitationData = Omit<InvitationData, "guest">;

export type SharedRuntimeResolvedAsset = SharedRuntimePublishedAsset & { src: string };

/** Shared document enriched only at the server rendering boundary. */
export type SharedRuntimeInvitationData = Omit<SharedRuntimePublishedDocument, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  /** Resolved only by the authoritative visual renderer; never an arbitrary URL or CSS input. */
  decorations?: Array<{
    assetKey: import("./noviAssets/catalog").NoviAssetKey;
    placement: import("./noviAssets/catalog").NoviDecorationPlacement;
  }>;
  heroFocalPoint?: "center" | "top" | "right" | "bottom" | "left";
  moments?: import("./invitationConfigV1").ContentConfig["moments"];
  narrative?: import("./narrative").NarrativeConfig;
  guest: InvitationGuest | null;
  rsvp: InvitationRsvp | null;
  music: InvitationMusic | null;
  theme: import("./theme").SharedRuntimeResolvedTheme;
  /** Derived after canonical compilation; absent only for transitional v1 snapshots. */
  compositionProfile?: import("./composition/contracts").ContentProfile;
};

export type RuntimeInvitationData = import("../templates/xv-romantico/v1/project").XvRomanticoInvitationData | InvitationData | SharedRuntimeInvitationData | import("../templates/rosa-ceremonial/v1/project").RosaInvitationData | import("../templates/luz-de-gracia/v1/project").LuzInvitationData;

/** A stored runtime document can be legacy/bespoke or the future shared v1 shape. */
export type RuntimePublishedDocument =
  | PublishedInvitationData
  | SharedRuntimePublishedDocument
  | import("./invitationConfigV1").InvitationConfigV1Published
  | import("../templates/rosa-ceremonial/v1/schema").RosaPublished
  | import("../templates/luz-de-gracia/v1/schema").LuzPublished
  | import("../templates/xv-romantico/v1/schema").XvRomanticoPublished;
export type RuntimeDraftDocument =
  | PublishedInvitationData
  | SharedRuntimeDraftDocument
  | import("./invitationConfigV1").InvitationConfigV1Draft
  | import("../templates/rosa-ceremonial/v1/schema").RosaDraft
  | import("../templates/luz-de-gracia/v1/schema").LuzDraft
  | import("../templates/xv-romantico/v1/schema").XvRomanticoDraft;

export function isLegacyRuntimeDocument(
  document: RuntimePublishedDocument | RuntimeDraftDocument | RuntimeInvitationData,
): document is PublishedInvitationData {
  return !("schemaVersion" in document);
}

export function isSharedRuntimeDocument(
  document: RuntimePublishedDocument | RuntimeDraftDocument | RuntimeInvitationData,
): document is SharedRuntimePublishedDocument | SharedRuntimeDraftDocument {
  return document.release.implementationKey === "shared-runtime" && document.release.version === 1 && "schemaVersion" in document && "facts" in document;
}

export function isInvitationConfigV1(
  document: RuntimePublishedDocument | RuntimeDraftDocument | RuntimeInvitationData,
): document is
  | import("./invitationConfigV1").InvitationConfigV1Draft
  | import("./invitationConfigV1").InvitationConfigV1Published {
  return document.release.implementationKey === "shared-runtime" && document.release.version === 1 && "schemaVersion" in document && "publicFacts" in document;
}

export function isRosaDocument(
  document: RuntimePublishedDocument | RuntimeDraftDocument | RuntimeInvitationData,
): document is import("../templates/rosa-ceremonial/v1/schema").RosaDraft | import("../templates/rosa-ceremonial/v1/schema").RosaPublished | import("../templates/rosa-ceremonial/v1/project").RosaInvitationData {
  return document.release.implementationKey === "rosa-ceremonial" && document.release.version === 1 && "publicFacts" in document;
}

export function isXvRomanticoDocument(
  document: RuntimePublishedDocument | RuntimeDraftDocument | RuntimeInvitationData,
): document is import("../templates/xv-romantico/v1/schema").XvRomanticoDraft | import("../templates/xv-romantico/v1/schema").XvRomanticoPublished | import("../templates/xv-romantico/v1/project").XvRomanticoInvitationData {
  return document.release.implementationKey === "xv-romantico" && document.release.version === 1 && "publicFacts" in document;
}

export function isLuzDocument(
  document: RuntimePublishedDocument | RuntimeDraftDocument | RuntimeInvitationData,
): document is import("../templates/luz-de-gracia/v1/schema").LuzDraft | import("../templates/luz-de-gracia/v1/schema").LuzPublished | import("../templates/luz-de-gracia/v1/project").LuzInvitationData {
  return document.release.implementationKey === "luz-de-gracia" && document.release.version === 1 && "publicFacts" in document;
}
