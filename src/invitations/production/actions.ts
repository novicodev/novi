"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/actions/events";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { AuthoredRuntimeDraftSchema } from "@/invitations/runtime/authoredConfig";
import { fingerprintInvitationConfigDraft } from "@/invitations/runtime/lifecycle";
import {
  createRuntimeStorageAdapter,
  resolveProjectRuntimeBuild,
  type RuntimeBuildContext,
} from "@/invitations/runtime/projectRuntimeBuild";
import { publishInvitationConfigV1Snapshot } from "@/invitations/runtime/publishOperation";

/**
 * Simplified production (ADR 0035): save draft → preview → publish the
 * previewed revision. `runtime_revision` is the only freshness token; source
 * invalidation triggers advance it and mark the draft stale.
 */
const PILOT_IMPLEMENTATION_KEYS: readonly string[] = ["rosa-ceremonial"];

const ProjectIdSchema = z.uuid();
const RevisionSchema = z.number().int().nonnegative();

function invalidInput(): ActionResult<never> {
  return { success: false, error: "Proyecto o revisión inválidos.", code: "VALIDATION_ERROR" };
}

function releaseLabel(context: RuntimeBuildContext) {
  return `${context.candidate.release.implementationKey}@${context.candidate.release.version}`;
}

async function resolvePilotBuild(projectId: string) {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" } as const;
  const built = await resolveProjectRuntimeBuild(supabase, projectId);
  if (!built.success) return built;
  if (!PILOT_IMPLEMENTATION_KEYS.includes(built.data.candidate.release.implementationKey)) {
    return { success: false, error: "Esta plantilla aún usa el flujo de aprobación.", code: "VALIDATION_ERROR" } as const;
  }
  return { success: true, data: { supabase, context: built.data } } as const;
}

export async function saveInvitationDraft(
  projectId: string,
): Promise<ActionResult<{ revision: number; release: string; savedAt: string }>> {
  if (!ProjectIdSchema.safeParse(projectId).success) return invalidInput();
  const resolved = await resolvePilotBuild(projectId);
  if (!resolved.success) return resolved;
  const { supabase, context } = resolved.data;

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

  // #374: the first saved draft moves a `ready` project to `in_progress`
  // through the audited RPC. Its status guard makes this a no-op once the
  // project has left `ready`; the draft is already saved either way, so a
  // failed transition never fails the save.
  await supabase.rpc("transition_project_status", {
    p_project_id: projectId,
    p_target_status: "in_progress",
    p_expected_status: "ready",
  });

  return {
    success: true,
    data: { revision: result.data.runtime_revision, release: releaseLabel(context), savedAt: context.candidate.provenance.capturedAt },
  };
}

export async function publishInvitationDraft(
  projectId: string,
  revision: number,
): Promise<ActionResult<{ revision: number; release: string; publicPath: string; publishedAt: string }>> {
  if (!ProjectIdSchema.safeParse(projectId).success || !RevisionSchema.safeParse(revision).success) return invalidInput();
  // Revalidates payment readiness and the ordered design before any media copy.
  const resolved = await resolvePilotBuild(projectId);
  if (!resolved.success) return resolved;
  const { supabase, context } = resolved.data;

  const conflict = { success: false, error: "El borrador cambió desde la vista previa. Guarda y revisa de nuevo.", code: "CONFLICT" } as const;
  if (context.stored.runtime_revision !== revision || context.stored.runtime_draft_stale) return conflict;
  const draft = AuthoredRuntimeDraftSchema.safeParse(context.stored.runtime_draft);
  if (!draft.success) return { success: false, error: "Guarda un borrador antes de publicar.", code: "VALIDATION_ERROR" };
  if (draft.data.release.implementationKey !== context.candidate.release.implementationKey
    || draft.data.release.version !== context.candidate.release.version) return conflict;

  let service: ReturnType<typeof createServiceRoleClient>;
  try {
    service = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }
  const publishedAt = new Date().toISOString();
  let failure: ActionResult<never> | null = null;
  let publishedRevision: number | null = null;
  try {
    await publishInvitationConfigV1Snapshot({
      draft: draft.data,
      sources: context.sourceAssets,
      storage: createRuntimeStorageAdapter(service),
      persist: async (_draft, published) => {
        const result = await supabase
          .from("events")
          .update({
            published_runtime: published,
            runtime_published_fingerprint: fingerprintInvitationConfigDraft(draft.data),
            status: "published",
            published_at: publishedAt,
          })
          .eq("id", context.eventId)
          .eq("project_id", projectId)
          .eq("runtime_revision", revision)
          .eq("runtime_draft_stale", false)
          .select("id, runtime_revision")
          .maybeSingle();
        if (result.error) {
          failure = { success: false, error: result.error.message, code: "DB_ERROR" };
          return { error: new Error(result.error.message) };
        }
        if (!result.data) {
          failure = conflict;
          return { error: new Error(conflict.error) };
        }
        publishedRevision = result.data.runtime_revision;
        return { error: null };
      },
    });
  } catch {
    return failure ?? { success: false, error: "No se pudo preparar la media autorizada. Verifica los archivos e inténtalo de nuevo.", code: "STORAGE_ERROR" };
  }

  return {
    success: true,
    data: { revision: publishedRevision!, release: releaseLabel(context), publicPath: `/${context.publicSlug}`, publishedAt },
  };
}
