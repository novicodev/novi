import { rosaV1Components } from "./presentation";
import { ReactRsvpCapabilitiesSchema } from "@/invitations/kit/rsvp/contract";
import { z } from "zod";
import {
  ContentConfigSchema,
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
  PublicFactsConfigSchema,
} from "@/invitations/runtime/invitationConfigV1";

export const RosaProductionSettingsSchema = z.object({
  revision: z.number().int().positive(),
  release: z.object({ implementationKey: z.literal("rosa-ceremonial"), version: z.literal(1) }).strict(),
  variant: z.literal("tul-floral"),
  palette: z.enum(["rosa-malva", "marfil-ciruela"]),
  typography: z.enum(["italianno-playfair", "parisienne-cormorant"]),
  // Optional for historical documents: omission keeps the v1 classic recipe.
  countdownVariant: z.enum(rosaV1Components.countdown.supported).optional(),
  heroFocalPoint: z.enum(["center", "top", "bottom"]),
}).strict();
export type RosaProductionSettings = z.infer<typeof RosaProductionSettingsSchema>;

const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const base = z.object({
  schemaVersion: z.literal(1),
  release: RosaProductionSettingsSchema.shape.release,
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
  content: ContentConfigSchema.extend({ moments: ContentConfigSchema.shape.moments.max(2) }),
  design: RosaProductionSettingsSchema.omit({ revision: true, release: true }).extend({
    artwork: z.literal("rosa-tul-v1"),
    sequence: z.enum(["compact", "ceremonial"]),
  }).strict(),
  capabilities: ReactRsvpCapabilitiesSchema,
}).strict();

function validateSequence(value: z.infer<typeof base>, ctx: z.RefinementCtx) {
  const kinds = value.content.moments.map((moment) => moment.kind);
  const valid = value.design.sequence === "compact"
    ? kinds.length === 1 && kinds[0] === "reception"
    : kinds.length === 2 && kinds[0] === "ceremony" && kinds[1] === "reception";
  if (!valid) ctx.addIssue({ code: "custom", path: ["content", "moments"], message: "Rosa requires reception, optionally preceded by ceremony." });
}
const draftAssets = InvitationConfigV1DraftSchema.shape.assets.max(1).refine((assets) => assets.every((asset) => asset.role === "hero"));
const publishedAssets = InvitationConfigV1PublishedSchema.shape.assets.max(1).refine((assets) => assets.every((asset) => asset.role === "hero"));
export const RosaDraftSchema = base.extend({ assets: draftAssets }).superRefine(validateSequence);
export const RosaPublishedSchema = base.extend({ assets: publishedAssets }).superRefine(validateSequence);
export type RosaDraft = z.infer<typeof RosaDraftSchema>;
export type RosaPublished = z.infer<typeof RosaPublishedSchema>;
