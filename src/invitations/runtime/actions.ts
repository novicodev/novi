"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActionResult } from "@/lib/actions/events";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { normalizeCapabilities } from "@/lib/onboarding/capabilities";
import { buildCorrectedEventState, resolveProjectEventTemplateKey } from "@/lib/onboarding/correction";
import type { AnswersTree } from "@/lib/onboarding/types";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { buildSharedRuntimeDraft } from "./buildInvitationData";
import { resolveSharedRuntimeCapabilityResolution } from "./capabilities";
import type { RuntimeSourceAsset } from "./publishAssets";
import { publishSharedRuntimeSnapshot } from "./publishOperation";
import { hasRuntimeRelease } from "./registry";
import { resolveDesignPlan } from "./resolveDesignPlan";
import { resolveRuntimeFacts } from "./runtimeFacts";
import { RuntimeReleaseSchema, SharedRuntimeDraftDocumentSchema } from "./schema";
import { fingerprintRuntimeSource } from "./sourceFingerprint";
import type { SharedRuntimeDraftDocument } from "./types";

type RuntimeBuildContext = {
  eventId: string;
  publicSlug: string;
  draft: SharedRuntimeDraftDocument;
  sourceAssets: RuntimeSourceAsset[];
  warnings: string[];
};

async function getRuntimeEventIdentity(supabase: SupabaseClient, eventId: string) {
  const { data: event, error } = await supabase.from("events").select("slug, project_id").eq("id", eventId).maybeSingle();
  if (error || !event) return { event: null, error };
  let projectSlug: string | null = null;
  if (event.project_id) {
    const result = await supabase.from("projects").select("slug").eq("id", event.project_id).maybeSingle();
    if (result.error) return { event: null, error: result.error };
    projectSlug = result.data?.slug ?? null;
  }
  return { event: { publicSlug: resolvePublicInvitationSlug(event.slug, projectSlug) }, error: null };
}

async function resolveProjectRuntimeBuild(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ActionResult<RuntimeBuildContext>> {
  const { data: project, error: projectError } = await supabase
    .from("projects").select("id, slug, packages(capabilities)").eq("id", projectId).maybeSingle();
  if (projectError) return { success: false, error: projectError.message, code: "DB_ERROR" };
  if (!project) return { success: false, error: "Proyecto no encontrado.", code: "NOT_FOUND" };

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, slug, name, type, template, form_answers, projects(template_id, templates(definition_ref))")
    .eq("project_id", projectId)
    .maybeSingle();
  if (eventError) return { success: false, error: eventError.message, code: "DB_ERROR" };
  if (!event) return { success: false, error: "El proyecto no tiene un evento.", code: "NOT_FOUND" };

  const projectCapabilities = normalizeCapabilities(
    (project.packages as unknown as { capabilities?: string[] } | null)?.capabilities ?? [],
  ).sort();
  let config;
  let corrected: ReturnType<typeof buildCorrectedEventState>;
  try {
    const templateKey = resolveProjectEventTemplateKey({
      eventTemplate: event.template,
      projectTemplateRef: (event.projects as { templates?: { definition_ref?: string | null } | null } | null)?.templates?.definition_ref ?? null,
    });
    corrected = buildCorrectedEventState({
      eventType: event.type ?? "otro",
      templateKey,
      answers: (event.form_answers ?? {}) as AnswersTree,
      eventIdentity: { name: event.name, slug: event.slug },
      capabilities: projectCapabilities,
    });
    config = InvitationConfigSchema.safeParse(corrected.invitation_config);
  } catch {
    return { success: false, error: "Completa los datos confirmados del evento antes de publicar.", code: "VALIDATION_ERROR" };
  }
  if (!config.success) {
    return { success: false, error: "Los datos confirmados del evento están incompletos o son inválidos.", code: "VALIDATION_ERROR" };
  }
  const runtimeFacts = resolveRuntimeFacts({
    answers: corrected.form_answers,
    identity: { name: event.name, slug: event.slug, type: event.type ?? "other" },
    capabilities: projectCapabilities,
  });

  const [briefResult, assetsResult] = await Promise.all([
    supabase.from("project_briefs").select("definition_id, definition_version, revision, title, summary, content").eq("project_id", projectId).maybeSingle(),
    supabase.from("project_assets").select("id, storage_path, mime_type, purpose, usage_consent_at, asset_intent, display_order, approved_alt, approved_caption, focal_point, crop_mode, created_at").eq("project_id", projectId).eq("purpose", "invitation").not("usage_consent_at", "is", null).in("asset_intent", ["hero", "gallery"]).order("asset_intent").order("display_order", { ascending: true }),
  ]);
  if (briefResult.error || assetsResult.error) {
    return { success: false, error: briefResult.error?.message ?? assetsResult.error?.message ?? "No se pudieron leer las fuentes de la invitación.", code: "DB_ERROR" };
  }
  if (!briefResult.data) {
    return { success: false, error: "Completa y guarda el brief antes de publicar la invitación.", code: "VALIDATION_ERROR" };
  }

  const assets = assetsResult.data ?? [];
  const capabilityResolution = resolveSharedRuntimeCapabilityResolution({
    release: { implementationKey: "shared-runtime", version: 1 },
    packageCapabilities: projectCapabilities,
    runtimeFacts,
    countdownEnabled: config.data.countdown.enabled,
  });
  const rsvpOmission = capabilityResolution.omitted.find((item) => item.capability === "rsvp-whatsapp");
  const warnings = projectCapabilities.includes("whatsappRsvp") && rsvpOmission
    ? [rsvpOmission.reason === "missing-payload"
      ? "WhatsApp RSVP se omitió: el teléfono confirmado no es válido."
      : "WhatsApp RSVP se omitió: falta un teléfono de confirmación alcanzable."]
    : [];
  const plan = resolveDesignPlan({
    brief: {
      definitionId: briefResult.data.definition_id,
      definitionVersion: briefResult.data.definition_version,
      revision: briefResult.data.revision,
      title: briefResult.data.title,
      summary: briefResult.data.summary,
      content: (briefResult.data.content ?? {}) as Record<string, unknown>,
    },
    capabilities: capabilityResolution.capabilities,
    assets: assets.map((asset) => ({ assetId: asset.id, assetIntent: asset.asset_intent, displayOrder: asset.display_order, approvedAlt: asset.approved_alt, purpose: asset.purpose, usageConsentAt: asset.usage_consent_at })),
  });
  if (!plan.ok) return { success: false, error: plan.error, code: "VALIDATION_ERROR" };

  const built = buildSharedRuntimeDraft({
    config: config.data,
    identity: { eventSlug: event.slug, projectSlug: project.slug },
    designPlan: plan.data,
    rsvp: capabilityResolution.rsvp,
    capturedAt: new Date().toISOString(),
    sourceSnapshots: {
      facts: { fingerprint: fingerprintRuntimeSource({
        config: config.data,
        runtimeFacts,
        eventSlug: event.slug,
        projectSlug: project.slug,
        capabilities: projectCapabilities,
      }) },
      brief: { revision: briefResult.data.revision, fingerprint: fingerprintRuntimeSource(briefResult.data) },
      assets: {
        count: assets.length,
        fingerprint: fingerprintRuntimeSource(assets.map((asset) => ({ id: asset.id, storagePath: asset.storage_path, mimeType: asset.mime_type, purpose: asset.purpose, usageConsentAt: asset.usage_consent_at, intent: asset.asset_intent, displayOrder: asset.display_order, approvedAlt: asset.approved_alt, approvedCaption: asset.approved_caption, focalPoint: asset.focal_point, cropMode: asset.crop_mode, createdAt: asset.created_at }))),
      },
    },
  });
  if (!built.ok) return { success: false, error: built.error, code: "VALIDATION_ERROR" };
  const parsed = SharedRuntimeDraftDocumentSchema.safeParse(built.data);
  if (!parsed.success || !hasRuntimeRelease(parsed.data.release)) {
    return { success: false, error: "El contrato Shared Runtime generado es inválido.", code: "VALIDATION_ERROR" };
  }
  return {
    success: true,
    data: {
      eventId: event.id,
      publicSlug: project.slug,
      draft: parsed.data,
      sourceAssets: assets.map((asset) => ({ id: asset.id, storage_path: asset.storage_path, mime_type: asset.mime_type })),
      warnings,
    },
  };
}

export async function saveRuntimeDraft(eventId: string, value: unknown): Promise<ActionResult<null>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const parsed = SharedRuntimeDraftDocumentSchema.safeParse(value);
  if (!parsed.success || !hasRuntimeRelease(parsed.data.release)) {
    return { success: false, error: "Invalid runtime document or release", code: "VALIDATION_ERROR" };
  }
  const identity = await getRuntimeEventIdentity(supabase, eventId);
  if (identity.error) return { success: false, error: identity.error.message, code: "DB_ERROR" };
  if (!identity.event) return { success: false, error: "Event not found", code: "NOT_FOUND" };
  if (identity.event.publicSlug !== parsed.data.facts.event.slug) {
    return { success: false, error: "Runtime document slug mismatch", code: "VALIDATION_ERROR" };
  }
  const { error } = await supabase.from("events").update({ runtime_draft: parsed.data }).eq("id", eventId);
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  return { success: true, data: null };
}

export async function buildAndSaveRuntimeDraft(
  projectId: string,
  release: unknown,
): Promise<ActionResult<{ release: string }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const parsedRelease = RuntimeReleaseSchema.safeParse(release);
  if (!parsedRelease.success || !hasRuntimeRelease(parsedRelease.data)) {
    return { success: false, error: "Invalid runtime release", code: "VALIDATION_ERROR" };
  }
  const built = await resolveProjectRuntimeBuild(supabase, projectId);
  if (!built.success) return built;
  const { error } = await supabase.from("events").update({ runtime_draft: built.data.draft }).eq("id", built.data.eventId);
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  return { success: true, data: { release: "shared-runtime@1" } };
}

export async function buildAndPublishSharedRuntime(
  projectId: string,
): Promise<ActionResult<{ release: string; publicPath: string; publishedAt: string; warnings: string[] }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  const built = await resolveProjectRuntimeBuild(supabase, projectId);
  if (!built.success) return built;

  let service: ReturnType<typeof createServiceRoleClient>;
  try { service = createServiceRoleClient(); }
  catch { return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" }; }
  const storage = {
    download: async (bucket: string, path: string) => service.storage.from(bucket).download(path),
    upload: async (bucket: string, path: string, data: Blob, options: { contentType: string }) => service.storage.from(bucket).upload(path, data, options),
    remove: async (bucket: string, paths: string[]) => {
      const { error } = await service.storage.from(bucket).remove(paths);
      if (error) throw error;
    },
  };
  const publishedAt = new Date().toISOString();
  let databaseError: string | null = null;
  try {
    await publishSharedRuntimeSnapshot({
      draft: built.data.draft,
      sources: built.data.sourceAssets,
      storage,
      persist: async (draft, published) => {
        const result = await supabase
          .from("events")
          .update({ runtime_draft: draft, published_runtime: published, status: "published", published_at: publishedAt })
          .eq("id", built.data.eventId)
          .eq("project_id", projectId)
          .select("id")
          .maybeSingle();
        if (result.error || !result.data) {
          databaseError = result.error?.message ?? "El evento cambió durante la publicación.";
          return { error: new Error(databaseError) };
        }
        return { error: null };
      },
    });
  } catch {
    return databaseError
      ? { success: false, error: databaseError, code: "DB_ERROR" }
      : { success: false, error: "No se pudo preparar la media autorizada. Verifica los archivos e inténtalo de nuevo.", code: "STORAGE_ERROR" };
  }
  return {
    success: true,
    data: {
      release: "shared-runtime@1",
      publicPath: `/i/${built.data.publicSlug}`,
      publishedAt,
      warnings: built.data.warnings,
    },
  };
}
