"use server";

import { validateProductionAnswers } from "@/lib/onboarding/production";

import { luzFactsFromAnswers } from "../templates/luz-de-gracia/v1/answers";
import { luzDeGraciaManifest } from "../templates/luz-de-gracia/v1/manifest";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions/events";
import { validateAssetPath } from "@/lib/project-brief/action-helpers";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import type { AnswersTree } from "@/lib/onboarding/types";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { CanonicalRuntimeInput, SemanticRuntimeAsset } from "./compiler/canonical";
import {
  AuthoredRuntimeDraftSchema,
  type AuthoredRuntimeDraft,
} from "./authoredConfig";
import {
  fingerprintInvitationConfigDraft,
  isSameInvitationConfigCandidate,
  RUNTIME_APPROVAL_POLICY,
} from "./lifecycle";
import type { RuntimeSourceAsset } from "./publishAssets";
import { publishInvitationConfigV1Snapshot } from "./publishOperation";
import { hasRuntimeRelease } from "./registry";

import { isProductionSchemaMissing, PRODUCTION_UNAVAILABLE } from "./productionSchema";
import { resolveProductionRecipe } from "./productionSettings";
import { rosaCeremonialManifest } from "../templates/rosa-ceremonial/v1/manifest";
import { xvRomanticoManifest } from "../templates/xv-romantico/v1/manifest";
import { ReleaseProductionSettingsSchema } from "./productionSettings";

import { compileRuntimeConfig } from "./compileRuntimeConfig";

const ProjectIdSchema = z.uuid();

type RuntimeEventState = {
  runtime_revision: number;
  runtime_draft: unknown;
  runtime_draft_fingerprint: string | null;
  runtime_draft_stale: boolean;
  runtime_approved_fingerprint: string | null;
  runtime_approval_policy: string | null;
};

type RuntimeBuildContext = {
  eventId: string;
  publicSlug: string;
  candidate: AuthoredRuntimeDraft;
  sourceAssets: RuntimeSourceAsset[];
  stored: RuntimeEventState;
};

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

async function resolveProjectRuntimeBuild(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ActionResult<RuntimeBuildContext>> {
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, slug, name, type, form_answers, runtime_revision, runtime_draft, runtime_draft_fingerprint, runtime_draft_stale, runtime_approved_fingerprint, runtime_approval_policy")
    .eq("project_id", projectId)
    .maybeSingle();
  if (isProductionSchemaMissing(eventError)) return { success: false, error: PRODUCTION_UNAVAILABLE, code: "CONFIGURATION_ERROR" };
  if (eventError) return { success: false, error: eventError.message, code: "DB_ERROR" };
  if (!event) return { success: false, error: "El proyecto no tiene un evento.", code: "NOT_FOUND" };

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, slug, project_mode, catalog_design_id, production_settings, order_id, orders(commercial_snapshot)")
    .eq("id", projectId)
    .maybeSingle();
  if (isProductionSchemaMissing(projectError)) return { success: false, error: PRODUCTION_UNAVAILABLE, code: "CONFIGURATION_ERROR" };
  if (projectError) return { success: false, error: projectError.message, code: "DB_ERROR" };
  if (!project) return { success: false, error: "Proyecto no encontrado.", code: "NOT_FOUND" };
  if (project.project_mode !== "shared-runtime") {
    return { success: false, error: "Este proyecto no usa Shared Runtime.", code: "VALIDATION_ERROR" };
  }

  const linkedOrder = project.orders as { commercial_snapshot?: { delivery?: { destination?: string } } } | null;
  if (linkedOrder?.commercial_snapshot?.delivery?.destination === "astro") {
    return { success: false, error: "Este pedido tiene entrega Astro; no admite producción Novi.", code: "VALIDATION_ERROR" };
  }

  const recipe = resolveProductionRecipe(project.catalog_design_id ?? null, project.production_settings);
  if (recipe.status !== "ready" && recipe.status !== "shared") {
    const messages = {
      pending: "Diseño pendiente de adaptación. No hay una receta compatible.",
      "confirmation-required": "Confirma Tul floral y guarda los ajustes de producción antes de generar.",
      invalid: "La receta fijada no está disponible o sus ajustes son inválidos.",
    };
    return { success: false, error: messages[recipe.status], code: "VALIDATION_ERROR" };
  }
  if (recipe.status === "ready") {
    const { data: order, error } = await supabase.from("orders").select("commercial_snapshot").eq("id", project.order_id).maybeSingle();
    const snapshot = order?.commercial_snapshot;
    if (error || (snapshot?.delivery && (snapshot.delivery.destination !== "novi"
      || snapshot.delivery.release?.implementationKey !== recipe.settings.release.implementationKey
      || snapshot.delivery.release?.version !== recipe.settings.release.version)) || snapshot?.design?.id !== project.catalog_design_id
      || (snapshot?.variant?.id && snapshot.variant.id !== recipe.settings.variant)) {
      return { success: false, error: "La receta no coincide con el diseño/variante confirmado en el pedido.", code: "VALIDATION_ERROR" };
    }
  }

  let commercialAccess;
  try { commercialAccess = await loadProjectCommercialAccess(createServiceRoleClient(), projectId); }
  catch { return { success: false, error: "No pudimos verificar los servicios contratados.", code: "DB_ERROR" }; }
  let correctedAnswers: AnswersTree;
  try {
    correctedAnswers = buildCorrectedEventState({
      eventType: event.type ?? "otro",
      templateKey: null,
      answers: (event.form_answers ?? {}) as AnswersTree,
      eventIdentity: { name: event.name, slug: event.slug },
      capabilities: commercialAccess.onboardingCapabilities,
      catalogDesignId: recipe.status === "ready" ? recipe.settings.release.implementationKey : null,
    }).form_answers;
  } catch {
    return {
      success: false,
      error: "Completa los datos confirmados del evento antes de generar la invitación.",
      code: "VALIDATION_ERROR",
    };
  }

  if (recipe.status === "ready" && recipe.settings.release.implementationKey === "luz-de-gracia") {
    if (event.type !== "first-communion") return { success: false, error: "Luz de Gracia requiere un evento de Primera Comunión.", code: "VALIDATION_ERROR" };
    const issues = validateProductionAnswers("first-communion", commercialAccess.onboardingCapabilities, correctedAnswers, "luz-de-gracia");
    if (issues.length) return { success: false, error: issues[0].message, code: "VALIDATION_ERROR" };
  }
  const readiness = await createServiceRoleClient().rpc("onboarding_commercial_ready", { p_project_id: projectId });
  if (readiness.error || readiness.data !== true) return { success: false, error: "Confirma el alcance y el pago antes de producir la invitación", code: "ACTIVATION_REQUIRED" };

  const [briefResult, assetsResult] = await Promise.all([
    recipe.status === "shared" ? supabase
      .from("project_briefs")
      .select("definition_id, definition_version, revision, title, summary, content")
      .eq("project_id", projectId)
      .maybeSingle() : Promise.resolve({ data: null, error: null }),
    supabase
      .from("project_assets")
      .select("id, project_id, storage_path, mime_type, purpose, usage_consent_at, asset_intent, display_order, approved_alt")
      .eq("project_id", projectId)
      .eq("purpose", "invitation")
      .not("usage_consent_at", "is", null)
      .in("asset_intent", ["hero", "gallery"])
      .order("asset_intent")
      .order("display_order", { ascending: true }),
  ]);
  if (briefResult.error || assetsResult.error) {
    return {
      success: false,
      error: briefResult.error?.message ?? assetsResult.error?.message ?? "No se pudieron leer las fuentes.",
      code: "DB_ERROR",
    };
  }
  if (recipe.status === "shared" && !briefResult.data) {
    return { success: false, error: "Completa y guarda el brief antes de generar la invitación.", code: "VALIDATION_ERROR" };
  }

  const allAssetRows = assetsResult.data ?? [];
  const assetRows = recipe.status === "ready"
    ? allAssetRows.filter((asset) => asset.id === recipe.settings.heroAssetId && asset.asset_intent === "hero")
    : allAssetRows;
  if (recipe.status === "ready" && recipe.settings.heroAssetId && (assetRows.length !== 1
    || !validateAssetPath(projectId, assetRows[0].storage_path.replace(/^\/+/, "").replace(/^projects\//, ""))
    || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(assetRows[0].mime_type))) {
    return { success: false, error: "La media seleccionada ya no está autorizada para este proyecto.", code: "VALIDATION_ERROR" };
  }
  const hasHero = assetRows.some((asset) => asset.asset_intent === "hero");
  const semanticAssets: SemanticRuntimeAsset[] = assetRows.map((asset) => ({
    assetId: asset.id,
    projectId: asset.project_id,
    purpose: asset.purpose,
    usageConsentAt: asset.usage_consent_at,
    intent: asset.asset_intent as "hero" | "gallery",
    alt: asset.approved_alt ?? "",
    order: asset.asset_intent === "hero"
      ? 0
      : (asset.display_order ?? 0) + (hasHero ? 1 : 0),
  }));
  const sources: CanonicalRuntimeInput = {
    projectId,
    factsRevision: 1,
    correctedAnswers,
    event: {
      name: event.name,
      slug: resolvePublicInvitationSlug(event.slug, project.slug),
      type: event.type ?? "other",
      timeZone: "America/Bogota",
    },
    commercialAccess,
    capabilityPayloads: {
      countdown: { target: "event-start" },
      ...(commercialAccess.behaviorCapabilities.includes("guest-personalization")
        ? { guestPersonalization: { source: "invitation-token" as const } }
        : {}),
    },
    assets: semanticAssets,
    capturedAt: new Date().toISOString(),
  };
  if (recipe.status === "ready") {
    if (recipe.settings.release.implementationKey !== "xv-romantico" && (event.form_answers as AnswersTree | null)?.hasOrganizedTransport === "yes") return { success: false, error: "El diseño confirmado no muestra transporte organizado. Revisa el diseño o los datos antes de entregar.", code: "VALIDATION_ERROR" };
    const manifest = recipe.settings.release.implementationKey === "luz-de-gracia" ? luzDeGraciaManifest : recipe.settings.release.implementationKey === "xv-romantico" ? xvRomanticoManifest : rosaCeremonialManifest;
    const unsupported = commercialAccess.behaviorCapabilities.filter((capability) => !(manifest.supportedCapabilities as readonly string[]).includes(capability));
    if (unsupported.length) return { success: false, error: `El diseño no ejecuta estos servicios contratados: ${unsupported.join(", ")}. Requiere revisión del alcance antes de entregar.`, code: "VALIDATION_ERROR" };
  }
  const releaseSettings = recipe.status === "ready" ? ReleaseProductionSettingsSchema.parse({
    revision: recipe.settings.revision, release: recipe.settings.release, variant: recipe.settings.variant,
    palette: recipe.settings.palette, typography: recipe.settings.typography, ...(recipe.settings.release.implementationKey === "luz-de-gracia" ? {} : { heroFocalPoint: recipe.settings.heroFocalPoint }),
  }) : null;
  const candidate = recipe.status === "ready"
    ? (releaseSettings!.release.implementationKey === "luz-de-gracia"
      ? compileRuntimeConfig({ release: { implementationKey: "luz-de-gracia", version: 1 }, sources: { projectId, factsRevision: sources.factsRevision, capturedAt: sources.capturedAt, event: { ...sources.event, type: "first-communion", timeZone: "America/Bogota" }, facts: luzFactsFromAnswers(correctedAnswers), settings: releaseSettings as import("../templates/luz-de-gracia/v1/schema").LuzProductionSettings, commercialAccess, capabilityPayloads: sources.capabilityPayloads } })
      : releaseSettings!.release.implementationKey === "xv-romantico"
      ? compileRuntimeConfig({ release: { implementationKey: "xv-romantico", version: 1 }, sources: { ...sources, settings: releaseSettings as import("../templates/xv-romantico/v1/schema").XvRomanticoProductionSettings } })
      : compileRuntimeConfig({ release: { implementationKey: "rosa-ceremonial", version: 1 }, sources: { ...sources, settings: releaseSettings as import("../templates/rosa-ceremonial/v1/schema").RosaProductionSettings } }))
    : compileRuntimeConfig({ release: { implementationKey: "shared-runtime", version: 1 }, sources: { ...sources,
      brief: {
        definitionId: briefResult.data!.definition_id,
        definitionVersion: briefResult.data!.definition_version,
        revision: briefResult.data!.revision,
        title: briefResult.data!.title,
        summary: briefResult.data!.summary,
        content: (briefResult.data!.content ?? {}) as Record<string, unknown>,
      },
    } });
  if (!candidate.ok) {
    return {
      success: false,
      error: candidate.errors[0]?.message ?? "No se pudo compilar InvitationConfigV1.",
      code: "VALIDATION_ERROR",
    };
  }
  if (!hasRuntimeRelease(candidate.data.release)) {
    return { success: false, error: "La release generada no está registrada.", code: "VALIDATION_ERROR" };
  }

  return {
    success: true,
    data: {
      eventId: event.id,
      publicSlug: project.slug,
      candidate: candidate.data,
      sourceAssets: assetRows.map((asset) => ({
        id: asset.id,
        storage_path: asset.storage_path,
        mime_type: asset.mime_type,
      })),
      stored: {
        runtime_revision: event.runtime_revision,
        runtime_draft: event.runtime_draft,
        runtime_draft_fingerprint: event.runtime_draft_fingerprint,
        runtime_draft_stale: event.runtime_draft_stale ?? true,
        runtime_approved_fingerprint: event.runtime_approved_fingerprint,
        runtime_approval_policy: event.runtime_approval_policy,
      },
    },
  };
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
  const storage = {
    download: async (bucket: string, path: string) => service.storage.from(bucket).download(path),
    upload: async (bucket: string, path: string, data: Blob, options: { contentType: string }) =>
      service.storage.from(bucket).upload(path, data, options),
    remove: async (bucket: string, paths: string[]) => {
      const { error } = await service.storage.from(bucket).remove(paths);
      if (error) throw error;
    },
  };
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
