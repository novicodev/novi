import { xvRomanticoV1Components } from "./presentation";
import { ReactRsvpCapabilitiesSchema } from "@/invitations/kit/rsvp/contract";
import { z } from "zod";
import { OrganizedTransportSchema } from "@/lib/onboarding/transport";
import {
  ContentConfigSchema,
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
  PublicFactsConfigSchema,
} from "@/invitations/runtime/invitationConfigV1";

export const XvRomanticoProductionSettingsSchema = z.object({
  revision: z.number().int().positive(),
  release: z.object({ implementationKey: z.literal("xv-romantico"), version: z.literal(1) }).strict(),
  variant: z.literal("jardin-floral"),
  palette: z.literal("rosa-marfil"),
  typography: z.literal("italianno-playfair"),
  // Optional for historical documents: omission keeps the v1 classic recipe.
  countdownVariant: z.enum(xvRomanticoV1Components.countdown.supported).optional(),
  heroFocalPoint: z.enum(["center", "top", "bottom"]),
}).strict();
export type XvRomanticoProductionSettings = z.infer<typeof XvRomanticoProductionSettingsSchema>;

const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const base = z.object({
  schemaVersion: z.literal(1),
  release: XvRomanticoProductionSettingsSchema.shape.release,
  provenance: z.object({
    source: z.literal("event-form-answers"),
    sourceRevision: z.number().int().positive(),
    capturedAt: z.iso.datetime({ offset: true }),
    sources: z.object({
      facts: z.object({ fingerprint }).strict(),
      settings: z.object({ revision: z.number().int().positive(), fingerprint }).strict(),
      entitlements: z.object({ fingerprint }).strict(),
      assets: z.object({ count: z.number().int().nonnegative().max(1), fingerprint }).strict(),
    }).strict(),
  }).strict(),
  publicFacts: PublicFactsConfigSchema.extend({
    event: PublicFactsConfigSchema.shape.event.extend({ type: z.literal("xv"), timeZone: z.literal("America/Bogota") }),
  }),
  content: ContentConfigSchema.extend({ moments: ContentConfigSchema.shape.moments.max(2), transport: OrganizedTransportSchema.optional() }),
  design: XvRomanticoProductionSettingsSchema.omit({ revision: true, release: true }).extend({
    artwork: z.literal("jardin-floral-v1"),
    sequence: z.enum(["compact", "ceremonial"]),
  }).strict(),
  capabilities: ReactRsvpCapabilitiesSchema,
}).strict();

function validateSequence(value: z.infer<typeof base>, ctx: z.RefinementCtx) {
  const kinds = value.content.moments.map((moment) => moment.kind);
  const valid = value.design.sequence === "compact"
    ? kinds.length === 1 && kinds[0] === "reception"
    : kinds.length === 2 && kinds[0] === "ceremony" && kinds[1] === "reception";
  if (!valid) ctx.addIssue({ code: "custom", path: ["content", "moments"], message: "La release requiere recepción, con ceremonia previa opcional." });
}
const draftAssets = InvitationConfigV1DraftSchema.shape.assets.max(1).refine((assets) => assets.every((asset) => asset.role === "hero"));
const publishedAssets = InvitationConfigV1PublishedSchema.shape.assets.max(1).refine((assets) => assets.every((asset) => asset.role === "hero"));
export const XvRomanticoDraftSchema = base.extend({ assets: draftAssets }).superRefine(validateSequence);
export const XvRomanticoPublishedSchema = base.extend({ assets: publishedAssets }).superRefine(validateSequence);
export type XvRomanticoDraft = z.infer<typeof XvRomanticoDraftSchema>;
export type XvRomanticoPublished = z.infer<typeof XvRomanticoPublishedSchema>;
