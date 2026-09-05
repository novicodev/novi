"use server";

import { getAuthorizedClient } from "@/lib/auth/authorization";
import type { ActionResult } from "@/lib/actions/events";
import { PublishedInvitationDataSchema } from "./schema";
import { hasRuntimeRelease } from "./registry";

export async function saveRuntimeDraft(
  eventId: string,
  value: unknown,
): Promise<ActionResult<null>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) {
    return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  }

  const parsed = PublishedInvitationDataSchema.safeParse(value);
  if (!parsed.success || !hasRuntimeRelease(parsed.data.release)) {
    return { success: false, error: "Invalid runtime document or release", code: "VALIDATION_ERROR" };
  }

  const { data: event } = await supabase.from("events").select("slug").eq("id", eventId).maybeSingle();
  if (!event) return { success: false, error: "Event not found", code: "NOT_FOUND" };
  if (event.slug !== parsed.data.event.slug) {
    return { success: false, error: "Runtime document slug mismatch", code: "VALIDATION_ERROR" };
  }

  const { error } = await supabase.from("events").update({ runtime_draft: parsed.data }).eq("id", eventId);
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  return { success: true, data: null };
}

export async function publishRuntimeInvitation(
  eventId: string,
): Promise<ActionResult<{ release: string }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) {
    return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  }

  const { data: event, error: readError } = await supabase
    .from("events")
    .select("slug, status, runtime_draft")
    .eq("id", eventId)
    .maybeSingle();
  if (readError) return { success: false, error: readError.message, code: "DB_ERROR" };
  if (!event) return { success: false, error: "Event not found", code: "NOT_FOUND" };

  const parsed = PublishedInvitationDataSchema.safeParse(event.runtime_draft);
  if (!parsed.success || !hasRuntimeRelease(parsed.data.release)) {
    return { success: false, error: "Invalid runtime draft or release", code: "PUBLISH_VALIDATION_FAILED" };
  }
  if (parsed.data.event.slug !== event.slug) {
    return { success: false, error: "Runtime draft slug mismatch", code: "PUBLISH_VALIDATION_FAILED" };
  }
  if (event.status !== "published") {
    return { success: false, error: "Event must be published first", code: "PUBLISH_VALIDATION_FAILED" };
  }

  const { error } = await supabase
    .from("events")
    .update({ published_runtime: parsed.data })
    .eq("id", eventId)
    .eq("status", "published");
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };

  return {
    success: true,
    data: { release: `${parsed.data.release.implementationKey}@${parsed.data.release.version}` },
  };
}
