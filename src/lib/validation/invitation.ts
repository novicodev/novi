import { z } from "zod";

// ── Sub-schemas ────────────────────────────────────────────────────────────

export const eventSchema = z.object({
  name: z.string().min(1, "Event name is required").max(100),
  slug: z
    .string()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug format"),
  type: z.string().min(1).max(50).default("event"),
  date: z.string().nullable().optional(), // ISO date "YYYY-MM-DD"
  time: z.string().nullable().optional(), // "HH:mm"
  location: z.string().nullable().optional(),
  description: z.string().max(500).nullable().optional(),
  protagonists: z.string().max(100).nullable().optional(),
});

export const heroSchema = z.object({
  title: z.string().max(120).default(""),
  subtitle: z.string().max(200).nullable().optional(),
  image: z.string().nullable().optional(), // public URL or Storage path; allow empty
});

export const countdownSchema = z.object({
  enabled: z.boolean().default(true),
  targetDate: z.string().nullable().optional(),
  title: z.string().max(100).nullable().optional(),
});

export const gallerySchema = z
  .array(z.string().min(1))
  .max(12, "Gallery cannot exceed 12 images")
  .default([]);

export const locationSchema = z.object({
  name: z.string().max(100).nullable().optional(),
  address: z.string().max(200).nullable().optional(),
  mapsUrl: z.string().nullable().optional(),
  description: z.string().max(300).nullable().optional(),
});

export const rsvpSchema = z.object({
  enabled: z.boolean().default(true),
  text: z.string().max(300).nullable().optional(),
  whatsappNumber: z.string().max(40).nullable().optional(),
  deadline: z.string().nullable().optional(),
  channel: z.enum(["whatsapp", "novi"]).nullable().optional(),
});

export const themeSchema = z.object({
  primaryColor: z.string().nullable().optional(),
  secondaryColor: z.string().nullable().optional(),
  fontFamily: z.string().nullable().optional(),
  bgPrimary: z.string().nullable().optional(),
  bgSurface: z.string().nullable().optional(),
  textMain: z.string().nullable().optional(),
  textMuted: z.string().nullable().optional(),
  brandPrimary: z.string().nullable().optional(),
  accentGold: z.string().nullable().optional(),
  accentBurgundy: z.string().nullable().optional(),
  accentPink: z.string().nullable().optional(),
  // Typography trio (astro-pattern-system, A1): additive nullable().optional()
  // tokens — no config_version bump, no migrator (ADR-0006).
  fontSerif: z.string().nullable().optional(),
  fontSans: z.string().nullable().optional(),
  fontScript: z.string().nullable().optional(),
});

export const introSchema = z.object({
  story: z.string().max(1200).nullable().optional(),
  guestLabel: z.string().max(100).nullable().optional(),
});

export const photoShareSchema = z.object({
  url: z.string().nullable().optional(),
  pending: z.boolean().nullable().optional(),
});

// ── Root InvitationConfig ──────────────────────────────────────────────────
// Single source of truth for draft_config / published_config.
// Used by: Server Actions, Zustand editor, InvitationRenderer, publish validation.

/**
 * Current blob-embedded schema version. The SCHEMA owns "current": the
 * migrator (lib/validation/migrations/invitationConfig.ts) reads this
 * constant, so a version bump happens here first and the chain-completeness
 * test fails until a migration step is added. `.default(1)` means blobs
 * persisted before versioning existed parse as v1 (additive back-compat —
 * no DB migration ever needed for additive schema changes).
 */
export const CURRENT_CONFIG_VERSION = 1;

export const InvitationConfigSchema = z.object({
  event: eventSchema,
  hero: heroSchema,
  countdown: countdownSchema,
  gallery: gallerySchema,
  location: locationSchema,
  rsvp: rsvpSchema,
  theme: themeSchema,
  intro: introSchema.nullable().optional(),
  photoShare: photoShareSchema.nullable().optional(),
  musicUrl: z.string().nullable().optional(),
  config_version: z.number().int().default(1),
});

export type InvitationConfig = z.infer<typeof InvitationConfigSchema>;

// ── Publishable refinement ─────────────────────────────────────────────────
// Publish requires at minimum: event.date present and hero.title non-empty.
// Additional invariants can be added without changing base schema.

export const publishableSchema = InvitationConfigSchema.refine(
  (v) => !!v.event.date && !!v.hero.title.trim(),
  {
    message: "Publish requires event date and hero title",
    path: ["hero", "title"],
  }
);

export type PublishableConfig = z.infer<typeof publishableSchema>;
