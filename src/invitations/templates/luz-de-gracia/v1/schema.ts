import { ReactRsvpCapabilitiesSchema } from "@/invitations/kit/rsvp/contract";
import { z } from "zod";
import {
  ContentConfigSchema,
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
  PublicFactsConfigSchema,
} from "@/invitations/runtime/invitationConfigV1";

export const LuzProductionSettingsSchema = z.object({
  revision: z.number().int().positive(),
  release: z.object({ implementationKey: z.literal("luz-de-gracia"), version: z.literal(1) }).strict(),
  variant: z.literal("arco-eucaristico"),
  palette: z.literal("marfil-oro"),
  typography: z.literal("cormorant-dm-sans"),
}).strict();
export type LuzProductionSettings = z.infer<typeof LuzProductionSettingsSchema>;

const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const base = z.object({
  schemaVersion: z.literal(1),
  release: LuzProductionSettingsSchema.shape.release,
  provenance: z.object({
    source: z.literal("event-form-answers"),
    sourceRevision: z.number().int().positive(),
    capturedAt: z.iso.datetime({ offset: true }),
    sources: z.object({
      facts: z.object({ fingerprint }).strict(),
      settings: z.object({ revision: z.number().int().positive(), fingerprint }).strict(),
      entitlements: z.object({ fingerprint }).strict(),
      assets: z.object({ count: z.literal(0), fingerprint }).strict(),
    }).strict(),
  }).strict(),
  publicFacts: PublicFactsConfigSchema.extend({
    event: PublicFactsConfigSchema.shape.event.extend({
      /** The shared public-facts vocabulary has no First Communion literal yet (#313). */
      type: z.enum(["other", "first-communion"]),
      timeZone: z.literal("America/Bogota"),
    }),
  }),
  content: ContentConfigSchema.extend({
    moments: ContentConfigSchema.shape.moments.max(2),
  }),
  design: LuzProductionSettingsSchema.omit({ revision: true, release: true }).extend({
    artwork: z.literal("luz-arco-v1"),
    sequence: z.enum(["compact", "ceremonial"]),
  }).strict(),
  capabilities: ReactRsvpCapabilitiesSchema,
}).strict();

function validateSequence(value: z.infer<typeof base>, ctx: z.RefinementCtx) {
  const kinds = value.content.moments.map((moment) => moment.kind);
  const valid = kinds.every((kind) => kind === "ceremony" || kind === "reception")
    && new Set(kinds).size === kinds.length
    && kinds.length === (value.design.sequence === "compact" ? 1 : 2);
  if (!valid) {
    ctx.addIssue({
      code: "custom",
      path: ["content", "moments"],
      message: "Luz de Gracia requires a ceremony, optionally followed by a reception.",
    });
  }
}

/** This release does not consume project media: the composition is complete without a photograph. */
const draftAssets = InvitationConfigV1DraftSchema.shape.assets.max(0);
const publishedAssets = InvitationConfigV1PublishedSchema.shape.assets.max(0);

export const LuzDraftSchema = base.extend({ assets: draftAssets }).superRefine(validateSequence);
export const LuzPublishedSchema = base.extend({ assets: publishedAssets }).superRefine(validateSequence);
export type LuzDraft = z.infer<typeof LuzDraftSchema>;
export type LuzPublished = z.infer<typeof LuzPublishedSchema>;
