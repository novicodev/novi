import { z } from "zod";
import { ReactRsvpCapabilitiesSchema } from "@/invitations/kit/rsvp/contract";
import { OrganizedTransportSchema } from "@/lib/onboarding/transport";
import {
  ContentConfigSchema,
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
  PublicFactsConfigSchema,
} from "@/invitations/runtime/invitationConfigV1";

/** What distinguishes one XV template's document from another; the facts are the same. */
export type XvRecipe<Key extends string, Variant extends string, Palette extends string, Typography extends string, Artwork extends string> = {
  key: Key;
  variant: Variant;
  palette: Palette;
  typography: Typography;
  artwork: Artwork;
};

const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const draftAssets = InvitationConfigV1DraftSchema.shape.assets.max(1).refine((assets) => assets.every((asset) => asset.role === "hero"));
const publishedAssets = InvitationConfigV1PublishedSchema.shape.assets.max(1).refine((assets) => assets.every((asset) => asset.role === "hero"));

function validateSequence(value: { content: { moments: Array<{ kind: string }> }; design: { sequence: "compact" | "ceremonial" } }, ctx: z.RefinementCtx) {
  const kinds = value.content.moments.map((moment) => moment.kind);
  const valid = value.design.sequence === "compact"
    ? kinds.length === 1 && kinds[0] === "reception"
    : kinds.length === 2 && kinds[0] === "ceremony" && kinds[1] === "reception";
  if (!valid) ctx.addIssue({ code: "custom", path: ["content", "moments"], message: "La release requiere recepción, con ceremonia previa opcional." });
}

/** Exact v1 schemas of an XV template: literal release and design, shared content. */
export function defineXvSchemas<const Key extends string, const Variant extends string, const Palette extends string, const Typography extends string, const Artwork extends string>(
  recipe: XvRecipe<Key, Variant, Palette, Typography, Artwork>,
) {
  const release = z.object({ implementationKey: z.literal(recipe.key), version: z.literal(1) }).strict();
  const look = {
    variant: z.literal(recipe.variant),
    palette: z.literal(recipe.palette),
    typography: z.literal(recipe.typography),
    heroFocalPoint: z.enum(["center", "top", "bottom"]),
  };
  const settings = z.object({ revision: z.number().int().positive(), release, ...look }).strict();
  const base = z.object({
    schemaVersion: z.literal(1),
    release,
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
    design: z.object({ ...look, artwork: z.literal(recipe.artwork), sequence: z.enum(["compact", "ceremonial"]) }).strict(),
    capabilities: ReactRsvpCapabilitiesSchema,
  }).strict();
  return {
    settings,
    draft: base.extend({ assets: draftAssets }).superRefine(validateSequence),
    published: base.extend({ assets: publishedAssets }).superRefine(validateSequence),
  };
}
