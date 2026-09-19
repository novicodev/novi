"use server";

import { getAuthorizedClient } from "@/lib/auth/authorization";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/events";
import { PublishedInvitationDataSchema, RuntimeDraftDocumentSchema } from "./schema";
import { hasRuntimeRelease } from "./registry";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import type { SupabaseClient } from "@supabase/supabase-js";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import {
  buildInvitationData,
  buildSharedRuntimeDraft,
  resolveSharedRuntimeCapabilities,
} from "./buildInvitationData";
import { resolveDesignPlan } from "./resolveDesignPlan";
import { RuntimeReleaseSchema } from "./schema";
import {
  isLegacyRuntimeDocument,
  isSharedRuntimeDocument,
  type RuntimeDraftDocument,
} from "./types";
import {
  publishSharedRuntimeAssets,
  RUNTIME_ASSETS_BUCKET,
} from "./publishAssets";
import {
  buildCorrectedEventState,
  resolveProjectEventTemplateKey,
} from "@/lib/onboarding/correction";
import type { AnswersTree } from "@/lib/onboarding/types";

async function getRuntimeEventIdentity(
  supabase: SupabaseClient,
  eventId: string,
) {
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("slug, project_id")
    .eq("id", eventId)
    .maybeSingle();
  if (eventError || !event) return { event: null, error: eventError };

  let projectSlug: string | null = null;
  if (event.project_id) {
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("slug")
      .eq("id", event.project_id)
      .maybeSingle();
    if (projectError) return { event: null, error: projectError };
    projectSlug = project?.slug ?? null;
  }

  return {
    event: {
      slug: event.slug,
      projectId: event.project_id as string | null,
      publicSlug: resolvePublicInvitationSlug(event.slug, projectSlug),
    },
    error: null,
  };
}

export async function saveRuntimeDraft(
  eventId: string,
  value: unknown,
): Promise<ActionResult<null>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) {
    return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  }

  const parsed = RuntimeDraftDocumentSchema.safeParse(value);
  if (
    !parsed.success ||
    (isLegacyRuntimeDocument(parsed.data) && !hasRuntimeRelease(parsed.data.release))
  ) {
    return { success: false, error: "Invalid runtime document or release", code: "VALIDATION_ERROR" };
  }

  const identity = await getRuntimeEventIdentity(supabase, eventId);
  if (identity.error) return { success: false, error: identity.error.message, code: "DB_ERROR" };
  if (!identity.event) return { success: false, error: "Event not found", code: "NOT_FOUND" };
  if (identity.event.publicSlug !== runtimeDocumentSlug(parsed.data)) {
    return { success: false, error: "Runtime document slug mismatch", code: "VALIDATION_ERROR" };
  }

  const { error } = await supabase.from("events").update({ runtime_draft: parsed.data }).eq("id", eventId);
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  return { success: true, data: null };
}

function runtimeDocumentSlug(document: RuntimeDraftDocument): string {
  return isSharedRuntimeDocument(document) ? document.facts.event.slug : document.event.slug;
}

export async function buildAndSaveRuntimeDraft(
  projectId: string,
  release: unknown,
): Promise<ActionResult<{ release: string }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const releaseParsed = RuntimeReleaseSchema.safeParse(release);
  if (!releaseParsed.success || !hasRuntimeRelease(releaseParsed.data)) {
    return { success: false, error: "Invalid runtime release", code: "VALIDATION_ERROR" };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, slug, packages(capabilities)")
    .eq("id", projectId)
    .maybeSingle();
  if (projectError) return { success: false, error: projectError.message, code: "DB_ERROR" };
  if (!project) return { success: false, error: "Project not found", code: "NOT_FOUND" };

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select(
      "id, slug, name, type, template, form_answers, projects(template_id, templates(definition_ref))",
    )
    .eq("project_id", projectId)
    .maybeSingle();
  if (eventError) return { success: false, error: eventError.message, code: "DB_ERROR" };
  if (!event) return { success: false, error: "Event not found", code: "NOT_FOUND" };

  // `form_answers` is the canonical project input. Existing projects can have
  // an obsolete/malformed derived blob while their answers remain valid (the
  // correction UI already proves this by deriving the same projection at
  // read-time). Build the runtime from that canonical source; do not silently
  // overwrite the stored invitation_config from this runtime action.
  let config;
  try {
    const templateKey = resolveProjectEventTemplateKey({
      eventTemplate: event.template,
      projectTemplateRef:
        (event.projects as { templates?: { definition_ref?: string | null } | null } | null)
          ?.templates?.definition_ref ?? null,
    });
    const corrected = buildCorrectedEventState({
      eventType: event.type ?? "otro",
      templateKey,
      answers: (event.form_answers ?? {}) as AnswersTree,
      eventIdentity: { name: event.name, slug: event.slug },
      capabilities: (project.packages as unknown as { capabilities?: string[] } | null)?.capabilities ?? [],
    });
    config = InvitationConfigSchema.safeParse(corrected.invitation_config);
  } catch {
    return {
      success: false,
      error: "No se pudo derivar una configuración válida desde las respuestas del proyecto.",
      code: "VALIDATION_ERROR",
    };
  }
  if (!config.success) {
    return {
      success: false,
      error: "La configuración derivada desde las respuestas del proyecto es inválida.",
      code: "VALIDATION_ERROR",
    };
  }
  let runtime: RuntimeDraftDocument | null;
  if (releaseParsed.data.implementationKey === "shared-runtime") {
    const [briefResult, assetsResult] = await Promise.all([
      supabase
        .from("project_briefs")
        .select("definition_id, definition_version, revision, title, summary, content")
        .eq("project_id", projectId)
        .maybeSingle(),
      supabase
        .from("project_assets")
        .select("id, filename, purpose, usage_consent_at")
        .eq("project_id", projectId)
        .eq("purpose", "invitation")
        .not("usage_consent_at", "is", null)
        .order("created_at", { ascending: true }),
    ]);
    if (briefResult.error || assetsResult.error) {
      return {
        success: false,
        error: briefResult.error?.message ?? assetsResult.error?.message ?? "No se pudieron leer las fuentes del runtime.",
        code: "DB_ERROR",
      };
    }
    if (!briefResult.data) {
      return { success: false, error: "Completa y guarda el brief antes de construir el runtime compartido.", code: "VALIDATION_ERROR" };
    }

    const plan = resolveDesignPlan({
      brief: {
        definitionId: briefResult.data.definition_id,
        definitionVersion: briefResult.data.definition_version,
        revision: briefResult.data.revision,
        title: briefResult.data.title,
        summary: briefResult.data.summary,
        content: (briefResult.data.content ?? {}) as Record<string, unknown>,
      },
      capabilities: resolveSharedRuntimeCapabilities(
        config.data,
        (project.packages as unknown as { capabilities?: string[] } | null)?.capabilities ?? [],
      ),
      assets: (assetsResult.data ?? []).map((asset) => ({
        assetId: asset.id,
        filename: asset.filename,
        purpose: asset.purpose,
        usageConsentAt: asset.usage_consent_at,
      })),
    });
    if (!plan.ok) return { success: false, error: plan.error, code: "VALIDATION_ERROR" };

    const built = buildSharedRuntimeDraft({
      config: config.data,
      identity: { eventSlug: event.slug, projectSlug: project.slug },
      designPlan: plan.data,
      capturedAt: new Date().toISOString(),
    });
    if (!built.ok) return { success: false, error: built.error, code: "VALIDATION_ERROR" };
    runtime = built.data;
  } else {
    runtime = buildInvitationData(
      config.data,
      { eventSlug: event.slug, projectSlug: project.slug },
      releaseParsed.data,
    );
  }
  if (!runtime) return { success: false, error: "Faltan datos confirmados para construir la invitación", code: "VALIDATION_ERROR" };

  const saved = await saveRuntimeDraft(event.id, runtime);
  if (!saved.success) return saved;
  return { success: true, data: { release: `${releaseParsed.data.implementationKey}@${releaseParsed.data.version}` } };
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
    .select("slug, status, runtime_draft, project_id")
    .eq("id", eventId)
    .maybeSingle();
  if (readError) return { success: false, error: readError.message, code: "DB_ERROR" };
  if (!event) return { success: false, error: "Event not found", code: "NOT_FOUND" };

  const parsed = RuntimeDraftDocumentSchema.safeParse(event.runtime_draft);
  if (
    !parsed.success ||
    (isLegacyRuntimeDocument(parsed.data) && !hasRuntimeRelease(parsed.data.release))
  ) {
    return { success: false, error: "Invalid runtime draft or release", code: "PUBLISH_VALIDATION_FAILED" };
  }
  const identity = await getRuntimeEventIdentity(supabase, eventId);
  if (identity.error) return { success: false, error: identity.error.message, code: "DB_ERROR" };
  if (!identity.event) return { success: false, error: "Event not found", code: "NOT_FOUND" };
  if (runtimeDocumentSlug(parsed.data) !== identity.event.publicSlug) {
    return { success: false, error: "Runtime draft slug mismatch", code: "PUBLISH_VALIDATION_FAILED" };
  }
  if (event.status !== "published") {
    return { success: false, error: "Event must be published first", code: "PUBLISH_VALIDATION_FAILED" };
  }

  let publishedRuntime: unknown;
  let copiedPaths: string[] = [];
  if (isSharedRuntimeDocument(parsed.data)) {
    if (!event.project_id && parsed.data.assets.length > 0) {
      return {
        success: false,
        error: "Shared Runtime assets require a project-owned event",
        code: "PUBLISH_VALIDATION_FAILED",
      };
    }

    let service;
    try {
      service = createServiceRoleClient();
    } catch {
      return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
    }

    const assetIds = [...new Set(parsed.data.assets.map((asset) => asset.assetId))];
    const { data: sourceAssets, error: sourceError } = assetIds.length
      ? await service
          .from("project_assets")
          .select("id, storage_path, mime_type")
          .eq("project_id", event.project_id!)
          .eq("purpose", "invitation")
          .not("usage_consent_at", "is", null)
          .in("id", assetIds)
      : { data: [], error: null };
    if (sourceError || (sourceAssets?.length ?? 0) !== assetIds.length) {
      return {
        success: false,
        error: "Runtime assets must be invitation assets with explicit consent",
        code: "PUBLISH_VALIDATION_FAILED",
      };
    }

    try {
      const published = await publishSharedRuntimeAssets(
        parsed.data,
        sourceAssets ?? [],
        {
          download: async (bucket, path) => service.storage.from(bucket).download(path),
          upload: async (bucket, path, data, options) => service.storage.from(bucket).upload(path, data, options),
          remove: async (bucket, paths) => {
            await service.storage.from(bucket).remove(paths);
          },
        },
      );
      copiedPaths = published.assets.map((asset) => asset.path);
      publishedRuntime = published;
    } catch {
      return {
        success: false,
        error: "Could not copy authorized runtime assets",
        code: "STORAGE_ERROR",
      };
    }
  } else {
    publishedRuntime = parsed.data;
  }

  const validatedPublished = PublishedInvitationDataSchema.safeParse(publishedRuntime);
  if (!validatedPublished.success) {
    if (copiedPaths.length) {
      try {
        const service = createServiceRoleClient();
        await service.storage.from(RUNTIME_ASSETS_BUCKET).remove(copiedPaths);
      } catch {
        // The publication is still blocked; cleanup is best effort only.
      }
    }
    return { success: false, error: "Invalid published runtime document", code: "PUBLISH_VALIDATION_FAILED" };
  }

  const { error } = await supabase
    .from("events")
    .update({ published_runtime: validatedPublished.data })
    .eq("id", eventId)
    .eq("status", "published");
  if (error) {
    if (copiedPaths.length) {
      try {
        const service = createServiceRoleClient();
        await service.storage.from(RUNTIME_ASSETS_BUCKET).remove(copiedPaths);
      } catch {
        // Report the database error without masking it; orphan cleanup is best effort.
      }
    }
    return { success: false, error: error.message, code: "DB_ERROR" };
  }

  return {
    success: true,
    data: { release: `${parsed.data.release.implementationKey}@${parsed.data.release.version}` },
  };
}
