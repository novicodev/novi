import { z } from "zod";

export const NARRATIVE_ROLES = ["opening", "reflection", "transition", "closing"] as const;
export const NarrativeRoleSchema = z.enum(NARRATIVE_ROLES);
export const NarrativeTargetSchema = z.enum(["moments", "venue", "rsvp", "gallery"]);

const authoredText = (max: number) => z.string().max(max)
  .refine((value) => value.trim().length > 0 && !/[<>]/.test(value), "Expected meaningful plain text");
const fields = {
  heading: authoredText(240).optional(),
  paragraphs: z.array(authoredText(1200)).max(8),
  attribution: authoredText(200).optional(),
};
const hasContent = (value: { heading?: string; paragraphs: string[] }) =>
  Boolean(value.heading?.trim()) || value.paragraphs.length > 0;

export const NarrativeBlockSchema = z.object(fields).strict()
  .refine(hasContent, "Attribution cannot create a narrative block");
export const NarrativeTransitionSchema = z.object({
  ...fields,
  target: NarrativeTargetSchema.optional(),
}).strict().refine(hasContent, "A transition requires narrative content");

/** Named slots, never a project-controlled section list or order. */
export const NarrativeConfigSchema = z.object({
  opening: NarrativeBlockSchema.optional(),
  reflection: NarrativeBlockSchema.optional(),
  transition: NarrativeTransitionSchema.optional(),
  closing: NarrativeBlockSchema.optional(),
}).strict();
export type NarrativeConfig = z.infer<typeof NarrativeConfigSchema>;

/** Defense at the rendering boundary: invalid slots disappear as complete units. */
export function projectNarrative(config: NarrativeConfig): NarrativeConfig {
  const projected: NarrativeConfig = {};
  for (const role of NARRATIVE_ROLES) {
    if (config[role] === undefined) continue;
    const result = NarrativeConfigSchema.shape[role].safeParse(config[role]);
    if (result.success && result.data) projected[role] = result.data;
  }
  return projected;
}
