import { z } from "zod";
import { NarrativeRoleSchema, NarrativeTargetSchema } from "../narrative";
import { SHARED_RUNTIME_LAYOUT_KEYS } from "../types";

export const SURFACE_ROLES = ["canvas", "soft", "contrast", "media"] as const;
export const DENSITIES = ["compact", "balanced", "spacious"] as const;
export const CONTENT_WIDTHS = ["text", "content", "wide", "full"] as const;
export const ALIGNMENTS = ["start", "center"] as const;
export const SECTION_LAYOUTS = ["stack", "split", "cluster", "feature"] as const;
export const TRANSITIONS = ["continuous", "rule", "surface-shift", "media-release"] as const;
export const SEMANTIC_SLOTS = [
  "hero", "guestGreeting", "narrative.opening", "narrative.reflection",
  "narrative.transition", "moments", "countdown", "venue", "map", "details",
  "gallery", "rsvp", "narrative.closing", "footer",
  // Reserved semantics, not new capabilities or publishable payloads.
  "music", "gift", "songRequest", "guestRsvp",
] as const;
export const COMPOSITION_BEAT_IDS = [
  "hero", "welcome", "reflection", "transition", "moments", "venue",
  "details", "gallery", "response", "music", "footer",
] as const;
export const DETAIL_KINDS = ["dressCode", "reservedColors", "gifts", "note"] as const;
export const PROFILE_CAPABILITIES = ["countdown", "guest-personalization", "rsvp-whatsapp"] as const;

const unique = <T,>(values: readonly T[]) => new Set(values).size === values.length;
const frameFields = {
  surface: z.enum(SURFACE_ROLES),
  density: z.enum(DENSITIES),
  width: z.enum(CONTENT_WIDTHS),
  alignment: z.enum(ALIGNMENTS),
  layout: z.enum(SECTION_LAYOUTS),
  transitionFromPrevious: z.enum(TRANSITIONS),
  omitWhenEmpty: z.literal(true),
};

/** Data-only contract for the future frame; no CSS, JSX or implementation props. */
export const SectionFrameSchema = z.object(frameFields).strict();
export const CompositionBeatSchema = z.object({
  id: z.enum(COMPOSITION_BEAT_IDS),
  slots: z.array(z.enum(SEMANTIC_SLOTS)).min(1).max(SEMANTIC_SLOTS.length).refine(unique),
  ...frameFields,
}).strict();
export const CompositionPlanReferenceSchema = z.object({
  key: z.enum(SHARED_RUNTIME_LAYOUT_KEYS),
  revision: z.literal(1),
}).strict();

/** References existing hero identities. Safe-area definitions belong to #216. */
export const HeroContractReferenceSchema = z.object({
  key: z.enum(["framed-portrait", "full-bleed", "editorial-overlay", "artwork-cover"]),
  revision: z.literal(1),
}).strict();

export const ContentProfileSchema = z.object({
  momentCount: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  narrativeRoles: z.array(NarrativeRoleSchema).max(4).refine(unique),
  transitionTarget: NarrativeTargetSchema.optional(),
  detailKinds: z.array(z.enum(DETAIL_KINDS)).max(4).refine(unique),
  hasHeroMedia: z.boolean(),
  galleryCount: z.number().int().min(0).max(24),
  capabilities: z.array(z.enum(PROFILE_CAPABILITIES)).max(3).refine(unique),
  hasVenueMap: z.boolean(),
  hasFooter: z.boolean(),
}).strict().refine((profile) => profile.galleryCount + Number(profile.hasHeroMedia) <= 24)
  .refine((profile) => !profile.transitionTarget || profile.narrativeRoles.includes("transition"));

export const ContentProfileConstraintSchema = z.object({
  momentCounts: z.array(z.union([z.literal(1), z.literal(2), z.literal(3)])).min(1).max(3).refine(unique),
  narrativeRoles: z.array(NarrativeRoleSchema).max(4).refine(unique),
  detailKinds: z.array(z.enum(DETAIL_KINDS)).max(4).refine(unique),
  heroMedia: z.enum(["optional", "required", "absent"]),
  maxGalleryCount: z.number().int().min(0).max(24),
  capabilities: z.array(z.enum(PROFILE_CAPABILITIES)).max(3).refine(unique),
}).strict();

/** Validates release-owned definitions, not project configuration. */
export const CompositionPlanSchema = CompositionPlanReferenceSchema.extend({
  heroContract: HeroContractReferenceSchema,
  beats: z.array(CompositionBeatSchema).min(1).max(COMPOSITION_BEAT_IDS.length),
  compatibility: ContentProfileConstraintSchema,
}).strict().refine((plan) => unique(plan.beats.map((beat) => beat.id)))
  .refine((plan) => unique(plan.beats.flatMap((beat) => beat.slots)))
  .refine((plan) => Boolean(plan.beats[0]?.slots.includes("hero")));

export type SurfaceRole = z.infer<typeof SectionFrameSchema>["surface"];
export type Density = z.infer<typeof SectionFrameSchema>["density"];
export type ContentWidth = z.infer<typeof SectionFrameSchema>["width"];
export type Alignment = z.infer<typeof SectionFrameSchema>["alignment"];
export type SectionLayout = z.infer<typeof SectionFrameSchema>["layout"];
export type Transition = z.infer<typeof SectionFrameSchema>["transitionFromPrevious"];
export type SemanticSlot = (typeof SEMANTIC_SLOTS)[number];
export type SectionFrame = z.infer<typeof SectionFrameSchema>;
export type CompositionBeat = z.infer<typeof CompositionBeatSchema>;
export type CompositionPlanReference = z.infer<typeof CompositionPlanReferenceSchema>;
export type CompositionPlan = z.infer<typeof CompositionPlanSchema>;
export type ContentProfile = z.infer<typeof ContentProfileSchema>;
export type ContentProfileConstraint = z.infer<typeof ContentProfileConstraintSchema>;
