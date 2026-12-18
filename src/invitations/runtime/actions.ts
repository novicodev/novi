"use server";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActionResult } from "@/lib/actions/events";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { AuthoredRuntimeDraftSchema } from "./authoredConfig";
import {
  fingerprintInvitationConfigDraft,
  isSameInvitationConfigCandidate,
  RUNTIME_APPROVAL_POLICY,
} from "./lifecycle";
import { createRuntimeStorageAdapter, resolveProjectRuntimeBuild } from "./projectRuntimeBuild";
import { publishInvitationConfigV1Snapshot } from "./publishOperation";

const ProjectIdSchema = z.uuid();

function invalidProject(): ActionResult<never> {
  return { success: false, error: "Proyecto inválido.", code: "VALIDATION_ERROR" };
}

async function markStoredDraftStale(
  supabase: SupabaseClient,
  eventId: string,
  draftFingerprint: string | null,
  revision: number,
) {
  if (!draftFingerprint) return;
  await supabase
    .from("events")
    .update({
      runtime_draft_stale: true,
      runtime_approved_fingerprint: null,
      runtime_approved_at: null,
      runtime_approved_by: null,
      runtime_approval_policy: null,
    })
    .eq("id", eventId)
    .eq("runtime_draft_fingerprint", draftFingerprint)
    .eq("runtime_revision", revision);
}

export async function generateInvitationConfigV1(
  projectId: string,
): Promise<ActionResult<{ release: string; generatedAt: string }>> {
  if (!ProjectIdSchema.safeParse(projectId).success) return invalidProject();
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const built = await resolveProjectRuntimeBuild(supabase, projectId);
  if (!built.success) return built;

  const fingerprint = fingerprintInvitationConfigDraft(built.data.candidate);
  const result = await supabase
    .from("events")
    .update({
      runtime_draft: built.data.candidate,
      runtime_draft_fingerprint: fingerprint,
      runtime_draft_stale: false,
      runtime_approved_fingerprint: null,
      runtime_approved_at: null,
      runtime_approved_by: null,
      runtime_approval_policy: null,
    })
    .eq("id", built.data.eventId)
    .eq("project_id", projectId)
    .eq("runtime_revision", built.data.stored.runtime_revision)
    .select("id")
    .maybeSingle();
  if (result.error || !result.data) {
    return { success: false, error: result.error?.message ?? "El evento cambió durante la generación.", code: result.error ? "DB_ERROR" : "CONFLICT" };
  }
  return {
    success: true,
    data: { release: `${built.data.candidate.release.implementationKey}@${built.data.candidate.release.version}`, generatedAt: built.data.candidate.provenance.capturedAt },
  };
}

export async function approveInvitationConfigV1(
  projectId: string,
): Promise<ActionResult<{ approvedAt: string }>> {
  if (!ProjectIdSchema.safeParse(projectId).success) return invalidProject();
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const userResult = await supabase.auth.getUser();
  if (userResult.error || !userResult.data.user?.id) {
    return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  }
  const built = await resolveProjectRuntimeBuild(supabase, projectId);
  if (!built.success) return built;

  const draft = AuthoredRuntimeDraftSchema.safeParse(built.data.stored.runtime_draft);
  const storedFingerprint = built.data.stored.runtime_draft_fingerprint;
  if (!draft.success || !storedFingerprint) {
    return { success: false, error: "Genera una configuración antes de aprobarla.", code: "VALIDATION_ERROR" };
  }
  const exactFingerprint = fingerprintInvitationConfigDraft(draft.data);
  if (
    built.data.stored.runtime_draft_stale
    || exactFingerprint !== storedFingerprint
    || !isSameInvitationConfigCandidate(draft.data, built.data.candidate)
  ) {
    await markStoredDraftStale(supabase, built.data.eventId, storedFingerprint, built.data.stored.runtime_revision);
    return { success: false, error: "La configuración está desactualizada. Regénérala antes de aprobar.", code: "CONFLICT" };
  }

  const approvedAt = new Date().toISOString();
  const result = await supabase
    .from("events")
    .update({
      runtime_approved_fingerprint: exactFingerprint,
      runtime_approved_at: approvedAt,
      runtime_approved_by: userResult.data.user.id,
      runtime_approval_policy: RUNTIME_APPROVAL_POLICY,
    })
    .eq("id", built.data.eventId)
    .eq("project_id", projectId)
    .eq("runtime_revision", built.data.stored.runtime_revision)
    .eq("runtime_draft_fingerprint", exactFingerprint)
    .eq("runtime_draft_stale", false)
    .select("id")
    .maybeSingle();
  if (result.error || !result.data) {
    return { success: false, error: result.error?.message ?? "Las fuentes cambiaron durante la aprobación.", code: "CONFLICT" };
  }
  return { success: true, data: { approvedAt } };
}

export async function publishApprovedInvitationConfigV1(
  projectId: string,
): Promise<ActionResult<{ release: string; publicPath: string; publishedAt: string }>> {
  if (!ProjectIdSchema.safeParse(projectId).success) return invalidProject();
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const built = await resolveProjectRuntimeBuild(supabase, projectId);
  if (!built.success) return built;

  const draft = AuthoredRuntimeDraftSchema.safeParse(built.data.stored.runtime_draft);
  const storedFingerprint = built.data.stored.runtime_draft_fingerprint;
  if (!draft.success || !storedFingerprint) {
    return { success: false, error: "Genera y aprueba una configuración antes de publicar.", code: "VALIDATION_ERROR" };
  }
  const exactFingerprint = fingerprintInvitationConfigDraft(draft.data);
  if (
    built.data.stored.runtime_draft_stale
    || exactFingerprint !== storedFingerprint
    || built.data.stored.runtime_approved_fingerprint !== exactFingerprint
    || built.data.stored.runtime_approval_policy !== RUNTIME_APPROVAL_POLICY
    || !isSameInvitationConfigCandidate(draft.data, built.data.candidate)
  ) {
    await markStoredDraftStale(supabase, built.data.eventId, storedFingerprint, built.data.stored.runtime_revision);
    return { success: false, error: "La aprobación ya no es vigente. Regenera y vuelve a aprobar.", code: "CONFLICT" };
  }

  let service: ReturnType<typeof createServiceRoleClient>;
  try {
    service = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }
  const storage = createRuntimeStorageAdapter(service);
  const publishedAt = new Date().toISOString();
  let databaseError: string | null = null;
  try {
    await publishInvitationConfigV1Snapshot({
      draft: draft.data,
      sources: built.data.sourceAssets,
      storage,
      persist: async (_approvedDraft, published) => {
        const result = await supabase
          .from("events")
          .update({
            published_runtime: published,
            runtime_published_fingerprint: exactFingerprint,
            status: "published",
            published_at: publishedAt,
          })
          .eq("id", built.data.eventId)
          .eq("project_id", projectId)
          .eq("runtime_revision", built.data.stored.runtime_revision)
          .eq("runtime_draft_fingerprint", exactFingerprint)
          .eq("runtime_approved_fingerprint", exactFingerprint)
          .eq("runtime_approval_policy", RUNTIME_APPROVAL_POLICY)
          .eq("runtime_draft_stale", false)
          .select("id")
          .maybeSingle();
        if (result.error || !result.data) {
          databaseError = result.error?.message ?? "Las fuentes cambiaron durante la publicación.";
          return { error: new Error(databaseError) };
        }
        return { error: null };
      },
    });
  } catch {
    return databaseError
      ? { success: false, error: databaseError, code: "CONFLICT" }
      : { success: false, error: "No se pudo preparar la media autorizada. Verifica los archivos e inténtalo de nuevo.", code: "STORAGE_ERROR" };
  }

  return {
    success: true,
    data: {
      release: `${built.data.candidate.release.implementationKey}@${built.data.candidate.release.version}`,
      publicPath: `/${built.data.publicSlug}`,
      publishedAt,
    },
  };
}
