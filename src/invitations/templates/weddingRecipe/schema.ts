import { z } from "zod";
import { STORY_FIGURE_IDS, STORY_FIGURE_LIMIT, STORY_PHRASE_LENGTH } from "@/lib/onboarding/storyFigures";
import { ContentConfigSchema } from "@/invitations/runtime/invitationConfigV1";
import { defineEventSchemas, type XvRecipe } from "../xvRecipe/schema";

/** What only a wedding answers. Each one is optional, and missing when the couple left it out. */
export const WeddingContentSchema = z.object({
  ceremony: z.enum(["religious", "civil"]).optional(),
  story: z.string().min(1).max(500).optional(),
  figures: z.array(z.object({ id: z.enum(STORY_FIGURE_IDS), text: z.string().min(1).max(STORY_PHRASE_LENGTH).optional() }).strict()).min(1).max(STORY_FIGURE_LIMIT).optional(),
  children: z.enum(["welcome", "adults_only"]).optional(),
  giftRegistryUrl: z.url({ protocol: /^https$/ }).max(2_048).optional(),
}).strict();

const content = ContentConfigSchema.extend({ moments: ContentConfigSchema.shape.moments.max(2), wedding: WeddingContentSchema.optional() });

/** Exact v1 schemas of a wedding template. Photos, song and confirmation follow the rules of the XV recipe. */
export function defineWeddingSchemas<const Key extends string, const Variant extends string, const Palette extends string, const Typography extends string, const Artwork extends string>(
  recipe: XvRecipe<Key, Variant, Palette, Typography, Artwork>,
) {
  return defineEventSchemas(recipe, "wedding", content);
}
