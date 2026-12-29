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
/** Photos a gallery shows. The form takes five in all, the main one included; the operator can add the rest. */
export const XV_GALLERY_MAX = 8;
const xvMedia = { role: z.enum(["hero", "gallery", "audio"]) };
const MAX_ASSETS = XV_GALLERY_MAX + 2;
const within = (assets: ReadonlyArray<{ role: string }>) => {
  const count = (role: string) => assets.filter((asset) => asset.role === role).length;
  return count("hero") <= 1 && count("audio") <= 1 && count("gallery") <= XV_GALLERY_MAX;
};
const draftAssets = z.array(InvitationConfigV1DraftSchema.shape.assets.element.extend(xvMedia)).max(MAX_ASSETS).refine(within);
const publishedAssets = z.array(InvitationConfigV1PublishedSchema.shape.assets.element.extend(xvMedia)).max(MAX_ASSETS).refine(within);
/** The song's file is the `audio` asset; here goes only its reviewed credit. */
const XvCapabilitiesSchema = ReactRsvpCapabilitiesSchema.safeExtend({
  music: z.object({
    payload: z.object({ title: z.string().min(1).max(160), artist: z.string().min(1).max(160).optional() }).strict(),
    fallback: z.literal("omit"),
  }).strict().optional(),
});

type EventDocument = { content: { moments: Array<{ kind: string }> }; design: { sequence: "compact" | "ceremonial" }; capabilities: { music?: unknown }; assets: ReadonlyArray<{ role: string }> };
/** Runs once the shape is valid. TypeScript can't follow it through a generic content, so the shape is stated here. */
function validateDocument(document: unknown, ctx: z.RefinementCtx) {
  const value = document as EventDocument;
  if (Boolean(value.capabilities.music) !== value.assets.some((asset) => asset.role === "audio")) ctx.addIssue({ code: "custom", path: ["capabilities", "music"], message: "La canción y su archivo van juntos." });
  const kinds = value.content.moments.map((moment) => moment.kind);
  const valid = value.design.sequence === "compact"
    ? kinds.length === 1 && kinds[0] === "reception"
    : kinds.length === 2 && kinds[0] === "ceremony" && kinds[1] === "reception";
  if (!valid) ctx.addIssue({ code: "custom", path: ["content", "moments"], message: "La release requiere recepción, con ceremonia previa opcional." });
}

const xvContent = ContentConfigSchema.extend({ moments: ContentConfigSchema.shape.moments.max(2), transport: OrganizedTransportSchema.optional() });

/** Exact v1 schemas of an XV template: literal release and design, shared content. */
export function defineXvSchemas<const Key extends string, const Variant extends string, const Palette extends string, const Typography extends string, const Artwork extends string>(
  recipe: XvRecipe<Key, Variant, Palette, Typography, Artwork>,
) {
  return defineEventSchemas(recipe, "xv", xvContent);
}

/** The same document for any kind of event: only its type and its content change. */
export function defineEventSchemas<const Key extends string, const Variant extends string, const Palette extends string, const Typography extends string, const Artwork extends string, const Type extends "xv" | "wedding", Content extends typeof ContentConfigSchema>(
  recipe: XvRecipe<Key, Variant, Palette, Typography, Artwork>, type: Type, content: Content,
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
        assets: z.object({ count: z.number().int().nonnegative().max(MAX_ASSETS), fingerprint }).strict(),
      }).strict(),
    }).strict(),
    publicFacts: PublicFactsConfigSchema.extend({
      event: PublicFactsConfigSchema.shape.event.extend({ type: z.literal(type), timeZone: z.literal("America/Bogota") }),
    }),
    content,
    design: z.object({ ...look, artwork: z.literal(recipe.artwork), sequence: z.enum(["compact", "ceremonial"]) }).strict(),
    capabilities: XvCapabilitiesSchema,
  }).strict();
  return {
    settings,
    draft: base.extend({ assets: draftAssets }).superRefine(validateDocument),
    published: base.extend({ assets: publishedAssets }).superRefine(validateDocument),
  };
}
