import { z } from "zod";
import { isBlockedSlug, SLUG_REGEX } from "@/lib/slug";

export const TemplateIdSchema = z.enum(["basic-event-v1", "editorial-calida-v1", "elegante-v1"]);

/** Default registry key for new events (parity-guarded against templateRegistry). */
export const DEFAULT_TEMPLATE_ID = "basic-event-v1" as const;

export const EventStatusSchema = z.enum(["draft", "published"]);

export const SlugSchema = z
  .string()
  .min(3)
  .max(60)
  .regex(SLUG_REGEX, "Slug must match ^[a-z0-9]+(?:-[a-z0-9]+)*$ (3-60 chars)")
  .refine((s) => !isBlockedSlug(s), {
    message: "BLOCKED_SLUG",
  });

export const CreateEventInputSchema = z.object({
  name: z.string().min(1).max(100),
  slug: SlugSchema.optional(), // if not provided, generate from name
  type: z.string().min(1).max(50).default("event"),
  template: TemplateIdSchema.default(DEFAULT_TEMPLATE_ID),
});

export type CreateEventInput = z.infer<typeof CreateEventInputSchema>;
export type TemplateId = z.infer<typeof TemplateIdSchema>;
export type EventStatus = z.infer<typeof EventStatusSchema>;
