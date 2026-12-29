import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActionResult } from "@/lib/actions/events";
import { signsNextDraft, withSignature } from "@/invitations/kit/signature/signature";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import { validateProductionAnswers } from "@/lib/onboarding/production";
import type { AnswersTree } from "@/lib/onboarding/types";
import { validateAssetPath } from "@/lib/project-brief/action-helpers";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import { createServiceRoleClient } from "@/lib/supabase/server";

import { getProductionTemplate } from "../templates/registry";
import type { AuthoredRuntimeDraft } from "./authoredConfig";
import type { CanonicalRuntimeInput, SemanticRuntimeAsset } from "./compiler/canonical";
import { compileProductionRecipe, compileRuntimeConfig } from "./compileRuntimeConfig";
import { isProductionSchemaMissing, PRODUCTION_UNAVAILABLE } from "./productionSchema";
import { releaseSettingsFor, resolveProductionRecipe } from "./productionSettings";
import type { RuntimeSourceAsset, RuntimeStorageAdapter } from "./publishAssets";
import { hasRuntimeRelease } from "./registry";

/**
 * Server-only source resolution shared by production actions. It is kept out
 * of "use server" modules so it never becomes a callable action endpoint.
 */

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"], AUDIO_TYPES = ["audio/mpeg", "audio/mp4", "audio/ogg"];

export type RuntimeEventState = {
  runtime_revision: number;
  runtime_draft: unknown;
  runtime_draft_fingerprint: string | null;
  runtime_draft_stale: boolean;
  runtime_approved_fingerprint: string | null;
  runtime_approval_policy: string | null;
};

export type RuntimeBuildContext = {
  eventId: string;
  publicSlug: string;
  candidate: AuthoredRuntimeDraft;
  sourceAssets: RuntimeSourceAsset[];
  stored: RuntimeEventState;
};

export async function resolveProjectRuntimeBuild(
  supabase: SupabaseClient,
  projectId: string,
  /** What the operator just chose; without it, `signsNextDraft` decides. */
  options: { signature?: boolean } = {},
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

  const template = recipe.status === "ready" ? getProductionTemplate(recipe.settings.release) : null;
  if (recipe.status === "ready" && !template) return { success: false, error: "La receta fijada no está disponible o sus ajustes son inválidos.", code: "VALIDATION_ERROR" };
  if (template?.eventTypes && !template.eventTypes.values.includes(event.type ?? "")) {
    return { success: false, error: template.eventTypes.message, code: "VALIDATION_ERROR" };
  }
  if (template?.production.validateProductionAnswers) {
    const issues = validateProductionAnswers(event.type ?? "otro", commercialAccess.onboardingCapabilities, correctedAnswers, template.release.implementationKey);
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
      .select("id, project_id, storage_path, mime_type, purpose, usage_consent_at, asset_intent, display_order, approved_alt, audio_title, audio_artist")
      .eq("project_id", projectId)
      .eq("purpose", "invitation")
      .not("usage_consent_at", "is", null)
      .in("asset_intent", ["hero", "gallery", "audio"])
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
  /** Contracted, and executed by the confirmed template. */
  const plays = (capability: "gallery" | "music") => commercialAccess.behaviorCapabilities.includes(capability)
    && Boolean((template?.production.supportedCapabilities as readonly string[] | undefined)?.includes(capability));
  const assetRows = recipe.status === "ready"
    ? allAssetRows.filter((asset) => asset.asset_intent === "hero" ? asset.id === recipe.settings.heroAssetId
      : asset.asset_intent === "gallery" ? plays("gallery") : asset.asset_intent === "audio" && plays("music"))
    : allAssetRows.filter((asset) => asset.asset_intent !== "audio");
  if (recipe.status === "ready" && ((recipe.settings.heroAssetId && !assetRows.some((asset) => asset.asset_intent === "hero"))
    || assetRows.some((asset) => !validateAssetPath(projectId, asset.storage_path.replace(/^\/+/, "").replace(/^projects\//, ""))
      || !(asset.asset_intent === "audio" ? AUDIO_TYPES : IMAGE_TYPES).includes(asset.mime_type)))) {
    return { success: false, error: "La media seleccionada ya no está autorizada para este proyecto.", code: "VALIDATION_ERROR" };
  }
  const hasHero = assetRows.some((asset) => asset.asset_intent === "hero");
  const position = (asset: (typeof assetRows)[number]) => asset.asset_intent === "hero" ? -1 : asset.asset_intent === "audio" ? 24 : asset.display_order ?? 0;
  const ordered = recipe.status === "ready" ? [...assetRows].sort((one, other) => position(one) - position(other)) : assetRows;
  const song = ordered.find((asset) => asset.asset_intent === "audio");
  const semanticAssets: SemanticRuntimeAsset[] = ordered.map((asset, index) => ({
    assetId: asset.id,
    projectId: asset.project_id,
    purpose: asset.purpose,
    usageConsentAt: asset.usage_consent_at,
    intent: asset.asset_intent as "hero" | "gallery" | "audio",
    alt: (asset.asset_intent === "audio" ? asset.audio_title : asset.approved_alt) ?? "",
    order: recipe.status === "ready" ? index : asset.asset_intent === "hero"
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
    ...(song?.audio_title ? { music: { title: song.audio_title, ...(song.audio_artist ? { artist: song.audio_artist } : {}) } } : {}),
    assets: semanticAssets,
    capturedAt: new Date().toISOString(),
  };
  if (recipe.status === "ready" && template) {
    if (!template.production.organizedTransport && (event.form_answers as AnswersTree | null)?.hasOrganizedTransport === "yes") return { success: false, error: "El diseño confirmado no muestra transporte organizado. Revisa el diseño o los datos antes de entregar.", code: "VALIDATION_ERROR" };
    const unsupported = commercialAccess.behaviorCapabilities.filter((capability) => !(template.production.supportedCapabilities as readonly string[]).includes(capability));
    if (unsupported.length) return { success: false, error: `El diseño no ejecuta estos servicios contratados: ${unsupported.join(", ")}. Requiere revisión del alcance antes de entregar.`, code: "VALIDATION_ERROR" };
  }
  const candidate = recipe.status === "ready"
    ? compileProductionRecipe(sources, releaseSettingsFor(recipe.settings))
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
      candidate: recipe.status === "ready" ? withSignature(candidate.data, signsNextDraft(event.runtime_draft, options.signature)) : candidate.data,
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

export function createRuntimeStorageAdapter(service: SupabaseClient): RuntimeStorageAdapter {
  return {
    download: async (bucket, path) => service.storage.from(bucket).download(path),
    upload: async (bucket, path, data, options) => service.storage.from(bucket).upload(path, data, options),
    remove: async (bucket, paths) => {
      const { error } = await service.storage.from(bucket).remove(paths);
      if (error) throw error;
    },
  };
}
