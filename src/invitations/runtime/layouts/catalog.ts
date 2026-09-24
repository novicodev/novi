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
  "text-block",
  "event-date-time",
  "venue",
  "countdown",
  "rsvp",
  "gallery",
  "music",
  "footer",
] as const;

export type SharedRuntimePrimitiveKey = (typeof SHARED_RUNTIME_PRIMITIVE_KEYS)[number];

type SharedRuntimeLayoutDefinition = {
  layoutKey: SharedRuntimeLayoutKey;
  designPlanKey: SharedRuntimeDesignPlanKey;
  variants: SharedRuntimeVariants;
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
    primitiveOrder: [
      "hero-media",
      "text-block",
      "event-date-time",
      "venue",
      "countdown",
      "rsvp",
      "gallery",
      "music",
      "footer",
    ],
    capabilityMatrix: {
      countdown: ["countdown"],
      "guest-personalization": [],
      music: ["music"],
      "rsvp-whatsapp": ["rsvp"],
      "venue-map": ["venue"],
    },
  },
  {
    layoutKey: "garden-editorial",
    designPlanKey: "garden-ceremony",
    variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
    primitiveOrder: [
      "hero-media",
      "text-block",
      "event-date-time",
      "countdown",
      "venue",
      "gallery",
      "rsvp",
      "music",
      "footer",
    ],
    capabilityMatrix: {
      countdown: ["countdown"],
      "guest-personalization": [],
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
