import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActionResult } from "@/lib/actions/events";
import { fingerprintInvitationConfigDraft } from "@/invitations/runtime/lifecycle";
import type { RuntimeBuildContext } from "@/invitations/runtime/projectRuntimeBuild";

/** Writes the compiled draft only if nothing changed since its sources were read. */
export async function persistDraft(
  supabase: SupabaseClient,
  projectId: string,
  context: RuntimeBuildContext,
): Promise<ActionResult<{ revision: number }>> {
  const result = await supabase
    .from("events")
    .update({
      runtime_draft: context.candidate,
      runtime_draft_fingerprint: fingerprintInvitationConfigDraft(context.candidate),
      runtime_draft_stale: false,
      // A saved draft supersedes any approval recorded by the legacy flow.
      runtime_approved_fingerprint: null,
      runtime_approved_at: null,
      runtime_approved_by: null,
      runtime_approval_policy: null,
    })
    .eq("id", context.eventId)
    .eq("project_id", projectId)
    .eq("runtime_revision", context.stored.runtime_revision)
    .select("id, runtime_revision")
    .maybeSingle();
  if (result.error) return { success: false, error: result.error.message, code: "DB_ERROR" };
  if (!result.data) return { success: false, error: "El evento cambió mientras se guardaba el borrador.", code: "CONFLICT" };
  return { success: true, data: { revision: result.data.runtime_revision } };
}
