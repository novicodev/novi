import type {
  RuntimeCapability,
  SharedRuntimeDesignPlanKey,
  SharedRuntimeLayoutKey,
  SharedRuntimeVariants,
} from "../types";

/**
 * The only behavior primitives a shared-runtime layout may compose. These
 * names are serializable identifiers, never component references or JSX.
 */
export const SHARED_RUNTIME_PRIMITIVE_KEYS = [
  "hero-media",
  "guest-greeting",
  "text-block",
  "event-date-time",
  "venue",
  "details",
  "countdown",
  "rsvp",
  "gallery",
  "music",
  "footer",
] as const;

export type SharedRuntimePrimitiveKey = (typeof SHARED_RUNTIME_PRIMITIVE_KEYS)[number];

export const SHARED_RUNTIME_SURFACE_PRESETS = ["base", "contrast", "soft", "media"] as const;
export const SHARED_RUNTIME_TYPE_SCALES = ["compact", "editorial", "display"] as const;
export const SHARED_RUNTIME_HERO_FOCAL_POINTS = ["center", "top", "right", "bottom", "left"] as const;

export type SharedRuntimeVisualPreset = {
  id: "portrait" | "garden" | "night" | "artwork";
  surface: (typeof SHARED_RUNTIME_SURFACE_PRESETS)[number];
  typeScale: (typeof SHARED_RUNTIME_TYPE_SCALES)[number];
  heroFocalPoint: (typeof SHARED_RUNTIME_HERO_FOCAL_POINTS)[number];
  allowedHeroFocalPoints: readonly (typeof SHARED_RUNTIME_HERO_FOCAL_POINTS)[number][];
};

type SharedRuntimeLayoutDefinition = {
  layoutKey: SharedRuntimeLayoutKey;
  designPlanKey: SharedRuntimeDesignPlanKey;
  variants: SharedRuntimeVariants;
  visualPreset: SharedRuntimeVisualPreset;
  primitiveOrder: readonly SharedRuntimePrimitiveKey[];
  capabilityMatrix: Readonly<Record<RuntimeCapability, readonly SharedRuntimePrimitiveKey[]>>;
};

/**
 * Closed choreography for shared-runtime@1. A future renderer resolves this
 * catalog by layoutKey and maps its primitive identifiers to literal imports.
 * Published data cannot provide component references, arbitrary sections, or
 * its own ordering.
 */
export const SHARED_RUNTIME_LAYOUT_CATALOG = [
  {
    layoutKey: "portrait-ceremony",
    designPlanKey: "celebration-portrait",
    variants: { hero: "framed-portrait", details: "stacked-cards", rsvp: "inline" },
    visualPreset: { id: "portrait", surface: "base", typeScale: "display", heroFocalPoint: "center", allowedHeroFocalPoints: ["center", "top"] },
    primitiveOrder: [
      "hero-media",
      "guest-greeting",
      "text-block",
      "event-date-time",
      "venue",
      "details",
      "countdown",
      "rsvp",
      "gallery",
      "music",
      "footer",
    ],
    capabilityMatrix: {
      countdown: ["countdown"],
      "guest-personalization": ["guest-greeting"],
      music: ["music"],
      "rsvp-whatsapp": ["rsvp"],
      "venue-map": ["venue"],
    },
  },
  {
    layoutKey: "garden-editorial",
    designPlanKey: "garden-ceremony",
    variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
    visualPreset: { id: "garden", surface: "soft", typeScale: "editorial", heroFocalPoint: "right", allowedHeroFocalPoints: ["right", "center"] },
    primitiveOrder: [
      "hero-media",
      "guest-greeting",
      "text-block",
      "event-date-time",
      "countdown",
      "venue",
      "details",
      "gallery",
      "rsvp",
      "music",
      "footer",
    ],
    capabilityMatrix: {
      countdown: ["countdown"],
      "guest-personalization": ["guest-greeting"],
      music: ["music"],
      "rsvp-whatsapp": ["rsvp"],
      "venue-map": ["venue"],
    },
  },
  {
    layoutKey: "night-editorial",
    designPlanKey: "night-ceremony",
    variants: { hero: "editorial-overlay", details: "statement", rsvp: "cta" },
    visualPreset: { id: "night", surface: "contrast", typeScale: "editorial", heroFocalPoint: "left", allowedHeroFocalPoints: ["left", "center"] },
    primitiveOrder: [
      "hero-media",
      "guest-greeting",
      "text-block",
      "event-date-time",
      "countdown",
      "details",
      "venue",
      "rsvp",
      "gallery",
      "music",
      "footer",
    ],
    capabilityMatrix: {
      countdown: ["countdown"],
      "guest-personalization": ["guest-greeting"],
      music: ["music"],
      "rsvp-whatsapp": ["rsvp"],
      "venue-map": ["venue"],
    },
  },
  {
    layoutKey: "artwork-celebration",
    designPlanKey: "artwork-ceremony",
    variants: { hero: "artwork-cover", details: "split", rsvp: "inline" },
    visualPreset: { id: "artwork", surface: "media", typeScale: "compact", heroFocalPoint: "top", allowedHeroFocalPoints: ["top", "center"] },
    primitiveOrder: [
      "hero-media",
      "guest-greeting",
      "event-date-time",
      "text-block",
      "venue",
      "details",
      "countdown",
      "rsvp",
      "gallery",
      "music",
      "footer",
    ],
    capabilityMatrix: {
      countdown: ["countdown"],
      "guest-personalization": ["guest-greeting"],
      music: ["music"],
      "rsvp-whatsapp": ["rsvp"],
      "venue-map": ["venue"],
    },
  },
] as const satisfies readonly SharedRuntimeLayoutDefinition[];

export type SharedRuntimeLayoutDefinitionEntry = (typeof SHARED_RUNTIME_LAYOUT_CATALOG)[number];

export function getSharedRuntimeLayout(
  layoutKey: SharedRuntimeLayoutKey,
): SharedRuntimeLayoutDefinitionEntry {
  const layout = SHARED_RUNTIME_LAYOUT_CATALOG.find((entry) => entry.layoutKey === layoutKey);
  if (!layout) throw new Error(`Unknown shared runtime layout: ${layoutKey}`);
  return layout;
}

export function isSharedRuntimeLayoutTupleAllowed(input: {
  layoutKey: SharedRuntimeLayoutKey;
  designPlanKey: SharedRuntimeDesignPlanKey;
  variants: SharedRuntimeVariants;
}): boolean {
  const layout = getSharedRuntimeLayout(input.layoutKey);
  return (
    layout.designPlanKey === input.designPlanKey &&
    layout.variants.hero === input.variants.hero &&
    layout.variants.details === input.variants.details &&
    layout.variants.rsvp === input.variants.rsvp
  );
}

/** Semantic focal points are cataloged presentation decisions, never coordinates. */
export function isSharedRuntimeHeroFocalPointAllowed(input: {
  layoutKey: SharedRuntimeLayoutKey;
  heroFocalPoint: (typeof SHARED_RUNTIME_HERO_FOCAL_POINTS)[number];
}): boolean {
  const allowed: readonly (typeof SHARED_RUNTIME_HERO_FOCAL_POINTS)[number][] =
    getSharedRuntimeLayout(input.layoutKey).visualPreset.allowedHeroFocalPoints;
  return allowed.includes(input.heroFocalPoint);
}

/**
 * A layout may advertise a capability only when every primitive it requires is
 * part of that layout's fixed choreography. Request-scoped capabilities have
 * no primitive because the loader, not the layout, owns their data source.
 */
export function isSharedRuntimeCapabilitySupportedByLayout(input: {
  layoutKey: SharedRuntimeLayoutKey;
  capability: RuntimeCapability;
}): boolean {
  const layout = getSharedRuntimeLayout(input.layoutKey);
  return layout.capabilityMatrix[input.capability].every((primitive) =>
    layout.primitiveOrder.includes(primitive),
  );
}
