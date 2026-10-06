import { z } from "zod";
import { XV_VISUAL_WORLDS } from "@/lib/project-brief/definition";
import { getSharedRuntimeLayout } from "../layouts/catalog";
import { NARRATIVE_ROLES } from "../narrative";
import type { InvitationGuest } from "../types";
import {
  CompositionPlanReferenceSchema, CompositionPlanSchema, ContentProfileSchema,
  DETAIL_KINDS, PROFILE_CAPABILITIES, SEMANTIC_SLOTS, SectionFrameSchema,
  type CompositionBeat, type CompositionPlan, type ContentProfile,
  type SectionFrame, type SemanticSlot,
} from "./contracts";

function beat(
  id: CompositionBeat["id"], slots: CompositionBeat["slots"],
  frame: Omit<SectionFrame, "omitWhenEmpty">,
): CompositionBeat {
  return { id, slots, ...frame, omitWhenEmpty: true };
}

const compatibility: CompositionPlan["compatibility"] = {
  momentCounts: [1, 2, 3], narrativeRoles: [...NARRATIVE_ROLES],
  detailKinds: [...DETAIL_KINDS], heroMedia: "optional", maxGalleryCount: 24,
  capabilities: [...PROFILE_CAPABILITIES],
};

// These are grammar definitions, not new treatments or renderer choreography.
const hero = (surface: SectionFrame["surface"]) => beat("hero", ["hero"], {
  surface, density: "spacious", width: "full", alignment: "center",
  layout: "feature", transitionFromPrevious: "continuous",
});
const welcome = beat("welcome", ["guestGreeting", "narrative.opening"], {
  surface: "canvas", density: "spacious", width: "text", alignment: "center",
  layout: "stack", transitionFromPrevious: "media-release",
});
const reflection = beat("reflection", ["narrative.reflection"], {
  surface: "soft", density: "balanced", width: "text", alignment: "center",
  layout: "stack", transitionFromPrevious: "continuous",
});
const transition = beat("transition", ["narrative.transition"], {
  surface: "canvas", density: "compact", width: "text", alignment: "center",
  layout: "stack", transitionFromPrevious: "continuous",
});
const moments = beat("moments", ["moments", "countdown"], {
  surface: "soft", density: "balanced", width: "content", alignment: "center",
  layout: "cluster", transitionFromPrevious: "surface-shift",
});
const venue = beat("venue", ["venue", "map"], {
  surface: "canvas", density: "balanced", width: "content", alignment: "start",
  layout: "split", transitionFromPrevious: "continuous",
});
const details = beat("details", ["details", "gift"], {
  surface: "soft", density: "compact", width: "content", alignment: "start",
  layout: "cluster", transitionFromPrevious: "rule",
});
const gallery = beat("gallery", ["gallery"], {
  surface: "media", density: "balanced", width: "wide", alignment: "center",
  layout: "feature", transitionFromPrevious: "surface-shift",
});
const response = beat("response", ["rsvp", "guestRsvp", "narrative.closing"], {
  surface: "contrast", density: "spacious", width: "text", alignment: "center",
  layout: "stack", transitionFromPrevious: "surface-shift",
});
const music = beat("music", ["music", "songRequest"], {
  surface: "canvas", density: "compact", width: "content", alignment: "center",
  layout: "cluster", transitionFromPrevious: "continuous",
});
const footer = beat("footer", ["footer"], {
  surface: "canvas", density: "compact", width: "content", alignment: "center",
  layout: "stack", transitionFromPrevious: "rule",
});

/** Recursively immutable release data; callers cannot edit a catalog entry. */
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

export const COMPOSITION_PLAN_CATALOG: readonly CompositionPlan[] = freeze([
  {
    key: "portrait-ceremony", revision: 1,
    heroContract: { key: "framed-portrait", revision: 1 },
    beats: [hero("canvas"), welcome, reflection, transition, moments, venue, details, response, gallery, music, footer],
    compatibility,
  },
  {
    key: "garden-editorial", revision: 1,
    heroContract: { key: "full-bleed", revision: 1 },
    beats: [hero("media"), welcome, reflection, transition, moments, venue, details, gallery, response, music, footer],
    compatibility,
  },
  {
    key: "night-editorial", revision: 1,
    heroContract: { key: "editorial-overlay", revision: 1 },
    beats: [hero("contrast"), welcome, reflection, transition, moments, details, venue, response, gallery, music, footer],
    compatibility,
  },
  {
    key: "artwork-celebration", revision: 1,
    heroContract: { key: "artwork-cover", revision: 1 },
    beats: [hero("media"), moments, welcome, reflection, transition, venue, details, response, gallery, music, footer],
    compatibility,
  },
].map((entry) => {
  const plan = CompositionPlanSchema.parse(entry);
  if (getSharedRuntimeLayout(plan.key).variants.hero !== plan.heroContract.key) {
    throw new Error(`Composition hero contract mismatch: ${plan.key}`);
  }
  return plan;
}));

const WorldCompositionTupleSchema = z.object({
  visualWorld: z.enum(XV_VISUAL_WORLDS),
  plan: CompositionPlanReferenceSchema,
}).strict();

/**
 * Only the mappings already delivered by resolveDesignConfig are enabled.
 * Night/artwork grammar exists without inventing a new brief selection policy.
 */
export const WORLD_COMPOSITION_TUPLES = freeze([
  { visualWorld: "rosa_ceremonial", plan: { key: "portrait-ceremony", revision: 1 } },
  { visualWorld: "cielo_de_ensueno", plan: { key: "portrait-ceremony", revision: 1 } },
  { visualWorld: "noche_de_gala", plan: { key: "portrait-ceremony", revision: 1 } },
  { visualWorld: "jardin_encantado", plan: { key: "garden-editorial", revision: 1 } },
  { visualWorld: "tierra_editorial", plan: { key: "portrait-ceremony", revision: 1 } },
].map((tuple) => WorldCompositionTupleSchema.parse(tuple)));

export function getCompositionPlan(identity: unknown): CompositionPlan {
  const ref = CompositionPlanReferenceSchema.parse(identity);
  const plan = COMPOSITION_PLAN_CATALOG.find((entry) => entry.key === ref.key && entry.revision === ref.revision);
  if (!plan) throw new Error("Unknown composition plan identity");
  return plan;
}

export function isCompositionCompatible(input: { plan: unknown; profile: unknown }): boolean {
  const identity = CompositionPlanReferenceSchema.safeParse(input.plan);
  const profile = ContentProfileSchema.safeParse(input.profile);
  if (!identity.success || !profile.success) return false;
  const constraint = getCompositionPlan(identity.data).compatibility;
  const value = profile.data;
  return constraint.momentCounts.includes(value.momentCount)
    && value.narrativeRoles.every((role) => constraint.narrativeRoles.includes(role))
    && value.detailKinds.every((kind) => constraint.detailKinds.includes(kind))
    && value.capabilities.every((capability) => constraint.capabilities.includes(capability))
    && value.galleryCount <= constraint.maxGalleryCount
    && (constraint.heroMedia === "optional" || value.hasHeroMedia === (constraint.heroMedia === "required"));
}

export function resolveCompositionPlan(input: {
  visualWorld: unknown; plan: unknown; profile: unknown;
}): { ok: true; plan: CompositionPlan } | { ok: false; reason: "invalid-tuple" | "incompatible-content" } {
  const tuple = WorldCompositionTupleSchema.safeParse({ visualWorld: input.visualWorld, plan: input.plan });
  if (!tuple.success || !WORLD_COMPOSITION_TUPLES.some((allowed) =>
    allowed.visualWorld === tuple.data.visualWorld
      && allowed.plan.key === tuple.data.plan.key && allowed.plan.revision === tuple.data.plan.revision,
  )) return { ok: false, reason: "invalid-tuple" };
  if (!isCompositionCompatible({ plan: tuple.data.plan, profile: input.profile })) {
    return { ok: false, reason: "incompatible-content" };
  }
  return { ok: true, plan: getCompositionPlan(tuple.data.plan) };
}

function availableSlots(profile: ContentProfile, guest: InvitationGuest | null | undefined): Set<SemanticSlot> {
  // Exhaustive by semantic slot: new vocabulary must define availability here.
  const available: Record<SemanticSlot, boolean> = {
    hero: true,
    guestGreeting: profile.capabilities.includes("guest-personalization") && Boolean(guest?.name.trim()),
    "narrative.opening": profile.narrativeRoles.includes("opening"),
    "narrative.reflection": profile.narrativeRoles.includes("reflection"),
    "narrative.transition": profile.narrativeRoles.includes("transition"),
    "narrative.closing": profile.narrativeRoles.includes("closing"),
    moments: true,
    countdown: profile.capabilities.includes("countdown"),
    venue: true,
    map: profile.hasVenueMap,
    details: profile.detailKinds.length > 0,
    gallery: profile.galleryCount > 0,
    rsvp: profile.capabilities.includes("rsvp-whatsapp"),
    footer: profile.hasFooter,
    music: false,
    gift: false,
    songRequest: false,
    guestRsvp: false,
  };
  // Target relations never manufacture destination content or capability UI.
  if (profile.transitionTarget && !available[profile.transitionTarget]) {
    available["narrative.transition"] = false;
  }
  return new Set(SEMANTIC_SLOTS.filter((slot) => available[slot]));
}

export type ResolvedCompositionBeat = {
  id: CompositionBeat["id"];
  slots: SemanticSlot[];
  frame: SectionFrame;
};

/**
 * Resolves only catalog identities. Empty groups have no frame or transition.
 * Guest content is supplied only by the trusted request loader, never a snapshot.
 * The future frame must still omit slots whose final renderer produces no content.
 */
export function resolveCompositionBeats(input: { plan: unknown; profile: unknown; guest?: InvitationGuest | null }): ResolvedCompositionBeat[] {
  const plan = getCompositionPlan(input.plan);
  const profile = ContentProfileSchema.parse(input.profile);
  if (!isCompositionCompatible({ plan: input.plan, profile })) throw new Error("Incompatible composition content");
  const available = availableSlots(profile, input.guest);
  return plan.beats.flatMap(({ id, slots, ...frame }) => {
    const populated = slots.filter((slot) => available.has(slot));
    return populated.length ? [{ id, slots: populated, frame: SectionFrameSchema.parse(frame) }] : [];
  });
}
