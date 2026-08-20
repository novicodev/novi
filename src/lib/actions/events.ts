"use server";

import { createClient } from "@/lib/supabase/server";
import { CreateEventInputSchema } from "@/lib/validation/event";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { generateSlug, isBlockedSlug } from "@/lib/slug";
import { defaultConfig } from "@/templates/basic-event-v1/config";

export type ActionResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string };

/**
 * Create a new event as draft.
 * Validates via Zod, checks blocklist, handles UNIQUE violation as SLUG_TAKEN.
 */
export async function createEvent(
  input: unknown
): Promise<ActionResult<{ id: string; slug: string }>> {
  const parsed = CreateEventInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  }

  const { name, type, template } = parsed.data;
  let slug = parsed.data.slug;

  if (!slug) {
    slug = generateSlug(name);
  }

  if (isBlockedSlug(slug)) {
    return { success: false, error: "Slug is reserved", code: "BLOCKED_SLUG" };
  }

  // Merge defaultConfig with event identity; keep Zod single source
  const draftConfig = {
    ...defaultConfig,
    event: {
      ...defaultConfig.event,
      name,
      slug,
      type,
    },
  };

  const configParsed = InvitationConfigSchema.safeParse(draftConfig);
  if (!configParsed.success) {
    return { success: false, error: configParsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .insert({
      name,
      slug,
      type,
      template,
      status: "draft",
      draft_config: configParsed.data,
    })
    .select("id, slug")
    .single();

  if (error) {
    // PostgreSQL unique_violation = 23505
    if (error.code === "23505" || error.message.includes("duplicate") || error.message.includes("unique")) {
      return { success: false, error: "Slug already taken", code: "SLUG_TAKEN" };
    }
    if (error.message.includes("CHECK") || error.message.includes("template")) {
      return { success: false, error: "Invalid template", code: "VALIDATION_ERROR" };
    }
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: { id: data.id, slug: data.slug } };
}

/**
 * Update only draft_config + updated_at.
 * Validates against InvitationConfigSchema; never touches published_config.
 * Returns validation error without DB write if Zod fails.
 */
export async function updateDraftConfig(
  eventId: string,
  config: unknown
): Promise<ActionResult> {
  const parsed = InvitationConfigSchema.safeParse(config);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  }

  if (parsed.data.gallery.length > 12) {
    return { success: false, error: "Gallery cannot exceed 12 images", code: "GALLERY_LIMIT_EXCEEDED" };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("events")
    .update({ draft_config: parsed.data })
    .eq("id", eventId);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: null };
}
