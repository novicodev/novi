"use server";

import { CreateEventInputSchema } from "@/lib/validation/event";
import {
  InvitationConfigSchema,
  publishableSchema,
} from "@/lib/validation/invitation";
import { migrateConfig } from "@/lib/validation/migrations/invitationConfig";
import { generateSlug, isBlockedSlug } from "@/lib/slug";
import { getTemplate } from "@/templates/registry";
import { defaultConfig as basicDefaultConfig } from "@/templates/basic-event-v1/config";
import { getAuthorizedClient } from "@/lib/auth/authorization";

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ActionResult<T = unknown> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      code?: string;
      /**
       * Structured multi-issue validation report. Populated ONLY at the
       * editor save boundary (updateDraftConfig) — render/publish paths stay
       * permissive single-message.
       */
      issues?: ValidationIssue[];
    };

function allIssues(error: { issues: { path: (string | number | symbol)[]; message: string }[] }): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

/**
 * Create a new event as draft.
 * Validates via Zod, checks blocklist, handles UNIQUE violation as SLUG_TAKEN.
 */
export async function createEvent(
  input: unknown
): Promise<ActionResult<{ id: string; slug: string }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };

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

  // Merge template-specific defaultConfig with event identity; keep Zod single source
  const baseConfig = getTemplate(template)?.defaultConfig ?? basicDefaultConfig;
  const draftConfig = {
    ...baseConfig,
    event: {
      ...baseConfig.event,
      name,
      slug,
      type,
    },
  };

  const configParsed = InvitationConfigSchema.safeParse(draftConfig);
  if (!configParsed.success) {
    return { success: false, error: configParsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  }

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
 * STRICT boundary: on validation failure returns ALL issues with their field
 * paths (never only the first) and performs NO DB write.
 */
export async function updateDraftConfig(
  eventId: string,
  config: unknown
): Promise<ActionResult> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };

  const parsed = InvitationConfigSchema.safeParse(config);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0].message,
      code: "VALIDATION_ERROR",
      issues: allIssues(parsed.error),
    };
  }

  if (parsed.data.gallery.length > 12) {
    return { success: false, error: "Gallery cannot exceed 12 images", code: "GALLERY_LIMIT_EXCEEDED" };
  }

  const { error } = await supabase
    .from("events")
    .update({ draft_config: parsed.data })
    .eq("id", eventId);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return { success: true, data: null };
}

/**
 * Publish an event atomically: draft_config → published_config.
 * - Loads draft_config from DB, validates InvitationConfigSchema then publishableSchema.
 * - publishableSchema requires event.date && hero.title (trimmed non-empty).
 * - On failure returns PUBLISH_VALIDATION_FAILED with Zod message.
 * - On success performs a single atomic UPDATE setting published_config = draft_config,
 *   status='published', published_at=now(), updated_at=now() where id=eventId.
 * - Never reads or writes draft from the public page — isolation is enforced by
 *   the public RSC querying only published_config where status='published'.
 */
export async function publishEvent(
  eventId: string
): Promise<ActionResult<{ publishedAt: string }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };

  const { data: event, error: fetchError } = await supabase
    .from("events")
    .select("id, draft_config")
    .eq("id", eventId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: fetchError.message, code: "DB_ERROR" };
  }

  if (!event) {
    return { success: false, error: "Event not found", code: "NOT_FOUND" };
  }

  // Migrator at the draft READ boundary (spec: config-migration) — v0 blobs
  // gain config_version; future-version blobs pass through and boundary Zod
  // decides. Publish stays permissive single-message (PUBLISH_VALIDATION_FAILED).
  const { config: migratedDraft } = migrateConfig(event.draft_config);

  const configParsed = InvitationConfigSchema.safeParse(migratedDraft);
  if (!configParsed.success) {
    return {
      success: false,
      error: configParsed.error.issues[0].message,
      code: "PUBLISH_VALIDATION_FAILED",
    };
  }

  const publishable = publishableSchema.safeParse(configParsed.data);
  if (!publishable.success) {
    return {
      success: false,
      error: publishable.error.issues[0].message,
      code: "PUBLISH_VALIDATION_FAILED",
    };
  }

  const now = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("events")
    .update({
      published_config: configParsed.data,
      status: "published",
      published_at: now,
      updated_at: now,
    })
    .eq("id", eventId);

  if (updateError) {
    return { success: false, error: updateError.message, code: "DB_ERROR" };
  }

  return { success: true, data: { publishedAt: now } };
}
