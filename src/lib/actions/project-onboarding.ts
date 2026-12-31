"use server";

import { z } from "zod";
import { saveAutomaticDraft } from "@/invitations/production/automaticDraft";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import { buildCorrectedEventState, migrateLegacyOnboardingAnswers, replaceSectionAnswers } from "@/lib/onboarding/correction";
import { resolveFormDefinition } from "@/lib/onboarding/filter";
import { evaluateRoute, sanitizeReachableAnswers, visibleFields } from "@/lib/onboarding/graph";
import { validateWizardTree } from "@/lib/onboarding/wizard";
import { resolveDefinition, validateBriefSave } from "@/lib/project-brief/definition";
import { CREATIVE_PROJECT_ASSET_PURPOSE_FILTER, classifyProjectAsset, PROJECT_ASSET_PURPOSES, clientProjectAssetPath, validateProjectAssetUpload, normalizeProjectAssetIntent, MAX_CLIENT_PROJECT_ASSETS, PROJECT_ASSETS_BUCKET, type ProjectAssetValidationError } from "@/lib/storage/project-assets";
import { AssetOperationIdSchema, uploadRecoverableAsset, findRecoverableAsset, deleteRecoverableAsset, pendingAssetOperations, isCreativeAsset, discardPendingUploads, promoteHeroAsset } from "@/lib/storage/project-asset-recovery";
import { evaluateXvReadiness } from "@/lib/onboarding/xvReadiness";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { productionDefinition, validateProductionAnswers } from "@/lib/onboarding/production";
import { photoDescription, PHOTO_TYPES, PHOTO_TYPE_ERROR } from "@/lib/onboarding/photos";

// ── Tokenized rate limiting (onboarding-specific, fail-closed, no PII) ──────
// Plan § "Rate limiting tokenizado": 20 req/min por token hash. Reutiliza el
// patrón de service_requests (consume_service_request_rate_limit) pero es
// específico a onboarding; sin RPC dedicado, se aplica en memoria por hash.
// Observable sin PII: solo hash prefix + código + latencia.

const ONBOARDING_RATE_LIMIT_MAX = 20;
const ONBOARDING_RATE_LIMIT_WINDOW_SECONDS = 60;
type Bucket = { count: number; windowStart: number };
const onboardingBuckets = new Map<string, Bucket>();

function consumeOnboardingRateLimit(tokenHash: string): boolean {
  const now = Date.now();
  const bucket = onboardingBuckets.get(tokenHash);
  if (!bucket || now - bucket.windowStart >= ONBOARDING_RATE_LIMIT_WINDOW_SECONDS * 1000) {
    onboardingBuckets.set(tokenHash, { count: 1, windowStart: now });
    return true;
  }
  if (bucket.count >= ONBOARDING_RATE_LIMIT_MAX) return false;
  bucket.count += 1;
  return true;
}

function observeOnboarding(requestHashPrefix: string, code: string, status: "accepted" | "rejected", startedAt: number) {
  const entry = { hashPrefix: requestHashPrefix.slice(0, 8), code, latencyMs: Date.now() - startedAt, status };
  (status === "accepted" ? console.info : console.warn)(`project_onboarding ${status}`, entry);
}

/** Long enough to fill in the whole form before reaching the photo step. */
const PHOTO_LINK_SECONDS = 6 * 60 * 60;
/** Uploads older than this are no longer in progress in another tab. */
const STALLED_UPLOAD_MS = 10 * 60 * 1000;
const FILE_ERRORS: Record<ProjectAssetValidationError, string> = {
  FILE_TOO_LARGE: "El archivo pesa demasiado. Usa una versión más liviana.",
  INVALID_MIME_TYPE: PHOTO_TYPE_ERROR,
  INVALID_FILE: "No pudimos leer ese archivo. Prueba con otra foto.",
  FILE_NAME_TOO_LONG: "El nombre del archivo es demasiado largo. Cámbialo y reintenta.",
};

type Result<T> = { success: true; data: T } | { success: false; error: string; code: string };
const TokenSchema = z.string().min(32).max(256);
const CheckpointSchema = z.object({
  token: TokenSchema,
  expectedRevision: z.number().int().nonnegative(),
  /** Step to resume after this checkpoint has been persisted. */
  currentStep: z.string().trim().min(1).max(80),
  sectionId: z.string().trim().min(1).max(80).optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
  brief: z.record(z.string(), z.unknown()).optional(),
}).strict().superRefine((value, ctx) => {
  if (value.answers !== undefined && value.sectionId === undefined) {
    ctx.addIssue({ code: "custom", path: ["sectionId"], message: "Falta la sección que se está guardando" });
  }
});

async function findAccess(token: string) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.from("project_onboarding_access")
    .select("id, project_id, status, revision, current_step")
    .eq("token_hash", hashOnboardingToken(token)).maybeSingle();
  if (error || !data) return { supabase, access: null };
  const readiness = await supabase.rpc("onboarding_commercial_ready", { p_project_id: data.project_id });
  return { supabase, access: !readiness.error && readiness.data === true ? data : null };
}

export async function getProjectOnboarding(token: string): Promise<Result<Record<string, unknown>>> {
  const startedAt = Date.now();
  if (!TokenSchema.safeParse(token).success) {
    observeOnboarding("invalid", "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  const hash = hashOnboardingToken(token);
  if (!consumeOnboardingRateLimit(hash)) {
    observeOnboarding(hash, "RATE_LIMITED", "rejected", startedAt);
    return { success: false, error: "Demasiadas solicitudes. Intenta más tarde.", code: "RATE_LIMITED" };
  }
  const { supabase, access } = await findAccess(token);
  if (!access || access.status === "revoked") {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  const [{ data: project }, { data: event }, { data: brief }, { data: assets, error: assetsError }] = await Promise.all([
    supabase.from("projects").select("id, status, package_id, template_id, slug, catalog_design_id, templates(definition_ref)").eq("id", access.project_id).maybeSingle(),
    supabase.from("events").select("id, name, type, date, time, location, celebrant, form_answers").eq("project_id", access.project_id).maybeSingle(),
    supabase.from("project_briefs").select("definition_id, definition_version, revision, title, summary, content").eq("project_id", access.project_id).maybeSingle(),
    supabase.from("project_assets").select("id, filename, mime_type, byte_size, storage_path, purpose, usage_consent_at, asset_intent, display_order").eq("project_id", access.project_id).or(CREATIVE_PROJECT_ASSET_PURPOSE_FILTER).order("created_at"),
  ]);
  if (!project || !event) {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  await supabase.from("project_onboarding_access").update({ last_used_at: new Date().toISOString() }).eq("id", access.id);
  observeOnboarding(hash, "ACCEPTED", "accepted", startedAt);
  try {
    const commercial = await loadProjectCommercialAccess(supabase, access.project_id);
    if (assetsError) return { success: false, code: "DB_ERROR", error: "No pudimos consultar los archivos. Reintenta." };
    const pending = await pendingAssetOperations(supabase, access.project_id);
    if (!pending.success) return pending;
    const merged = new Map<string, Record<string, unknown>>((assets ?? []).map((row) => [row.id, row]));
    for (const row of pending.data) merged.set(String(row.id), row);
    // The bucket is private: the photo step needs temporary links for its thumbnails.
    const photos = commercial.production ? [...merged.values()].filter((row) => !row.recovery_state && PHOTO_TYPES.includes(String(row.mime_type))) : [];
    if (photos.length) {
      const { data: links } = await supabase.storage.from(PROJECT_ASSETS_BUCKET).createSignedUrls(photos.map((row) => String(row.storage_path)), PHOTO_LINK_SECONDS);
      photos.forEach((row, index) => merged.set(String(row.id), { ...row, preview_url: links?.[index]?.signedUrl || null }));
    }
    return { success: true, data: { access, project, event, brief, assets: [...merged.values()], capabilities: commercial.onboardingCapabilities, entitlements: commercial.entitlements, production: commercial.production, catalogDesignId: commercial.catalogDesignId } };
  } catch {
    return { success: false, error: "No pudimos verificar los servicios contratados", code: "COMMERCIAL_UNAVAILABLE" };
  }
}

export async function saveProjectOnboardingCheckpoint(input: unknown): Promise<Result<{ revision: number }>> {
  const startedAt = Date.now();
  const parsed = CheckpointSchema.safeParse(input);
  if (!parsed.success) {
    const isTokenError = parsed.error.issues.some((i) => i.path[0] === "token");
    if (isTokenError) {
      observeOnboarding("invalid", "NOT_FOUND", "rejected", startedAt);
      return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
    }
    return { success: false, error: "Revisa los datos", code: "VALIDATION_ERROR" };
  }
  const hash = hashOnboardingToken(parsed.data.token);
  if (!consumeOnboardingRateLimit(hash)) {
    observeOnboarding(hash, "RATE_LIMITED", "rejected", startedAt);
    return { success: false, error: "Demasiadas solicitudes. Intenta más tarde.", code: "RATE_LIMITED" };
  }
  const { supabase, access } = await findAccess(parsed.data.token);
  if (!access || access.status !== "active") {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  if (access.revision !== parsed.data.expectedRevision) {
    observeOnboarding(hash, "REVISION_CONFLICT", "rejected", startedAt);
    return { success: false, error: "El formulario cambió; recarga la página", code: "REVISION_CONFLICT" };
  }
  const { data: event } = await supabase.from("events")
    .select("id, name, slug, type, form_answers, projects(templates(definition_ref))")
    .eq("project_id", access.project_id).maybeSingle();
  if (!event) return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  let commercial;
  try { commercial = await loadProjectCommercialAccess(supabase, access.project_id); }
  catch { return { success: false, error: "No pudimos verificar los servicios contratados", code: "COMMERCIAL_UNAVAILABLE" }; }
  if (commercial.production && parsed.data.brief !== undefined) return { success: false, error: "Este formulario no solicita preferencias visuales", code: "VALIDATION_ERROR" };
  let eventState: Record<string, unknown> | null = null;
  if (parsed.data.answers !== undefined) {
    const templateRef = (event.projects as { templates?: { definition_ref?: string } | null } | null)?.templates?.definition_ref ?? null;
    const caps = commercial.onboardingCapabilities;
    const persisted = (event.form_answers ?? {}) as Record<string, unknown>;
    const eventType = String(persisted.type ?? event.type ?? "otro");
    const definition = commercial.production ? productionDefinition(eventType, caps, commercial.catalogDesignId) : resolveFormDefinition(eventType, caps);
    const section = definition.sections.find((candidate) => candidate.id === parsed.data.sectionId);
    if (!section) return { success: false, error: "La sección no pertenece a este formulario", code: "VALIDATION_ERROR" };
    const sectionFieldIds = section.fields.map((field) => field.id);
    const allowed = new Set(sectionFieldIds);
    const unexpected = Object.keys(parsed.data.answers).filter((key) => !allowed.has(key));
    if (unexpected.length > 0) {
      return { success: false, error: "La sección contiene respuestas no válidas", code: "VALIDATION_ERROR" };
    }
    const replaced = migrateLegacyOnboardingAnswers(
      eventType,
      replaceSectionAnswers({ persisted, submitted: parsed.data.answers, sectionFieldIds }),
    );
    if (commercial.production && eventType === "xv" && parsed.data.answers.xvWelcome !== undefined) {
      replaced.xvTextMode = "have_text";
      replaced.xvTextAdjustment = "exact";
    }
    if (commercial.production && eventType === "xv" && parsed.data.answers.xvMusicInfo !== undefined) replaced.xvWantsMusic = true;
    const visible = new Set(visibleFields(section.fields, replaced).map((field) => field.id));
    const hiddenSubmitted = Object.keys(parsed.data.answers).filter((key) => !visible.has(key));
    if (hiddenSubmitted.length > 0) {
      return { success: false, error: "La sección contiene respuestas que ya no aplican", code: "VALIDATION_ERROR" };
    }
    const answers = EventFormAnswersSchema.safeParse(replaced);
    if (!answers.success) return { success: false, error: answers.error.issues[0].message, code: "VALIDATION_ERROR" };
    // Checkpoints merge one section at a time. Re-evaluate after a branch
    // decision so answers saved by the now-abandoned branch are removed before
    // correction/transforms run (the private flow has no client store cleanup).
    const route = evaluateRoute(definition, answers.data);
    const reachableAnswers = commercial.production ? answers.data : sanitizeReachableAnswers(answers.data, [...route.reachableFieldIds, "type"]);
    const state = buildCorrectedEventState({ eventType, templateKey: templateRef, answers: reachableAnswers, eventIdentity: { name: event.name, slug: event.slug }, capabilities: caps, catalogDesignId: commercial.production ? commercial.catalogDesignId : null });
    // Keep historical input outside the new capture view. Runtime correction
    // still filters it by its existing reachability/capability contracts.
    eventState = commercial.production ? { ...state, form_answers: replaced } : state;
  }
  const briefDefinition = event.type === "xv"
    ? { id: "brief-v3", version: 3 }
    : { id: "brief-v2", version: 2 };
  const { data, error } = await supabase.rpc("save_project_onboarding_checkpoint_v2", {
    p_access_id: access.id,
    p_expected_revision: access.revision,
    p_current_step: parsed.data.currentStep,
    p_event_id: event.id,
    p_event_state: eventState,
    p_brief_content: parsed.data.brief ?? null,
    p_brief_definition_id: briefDefinition.id,
    p_brief_definition_version: briefDefinition.version,
  });
  if (error) {
    observeOnboarding(hash, error.message.includes("Revision conflict") ? "REVISION_CONFLICT" : "DB_ERROR", "rejected", startedAt);
    return { success: false, error: error.message.includes("Revision conflict") ? "El formulario cambió; recarga la página" : "No pudimos guardar", code: error.message.includes("Revision conflict") ? "REVISION_CONFLICT" : "DB_ERROR" };
  }
  observeOnboarding(hash, "ACCEPTED", "accepted", startedAt);
  return { success: true, data: { revision: data.revision } };
}

export async function completeProjectOnboarding(input: unknown): Promise<Result<{ projectId: string; revision: number }>> {
  const startedAt = Date.now();
  const parsed = z.object({ token: TokenSchema, expectedRevision: z.number().int().nonnegative() }).strict().safeParse(input);
  if (!parsed.success) {
    const isTokenError = parsed.error.issues.some((i) => String(i.path[0]) === "token");
    if (isTokenError) {
      observeOnboarding("invalid", "NOT_FOUND", "rejected", startedAt);
      return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
    }
    return { success: false, error: "Solicitud inválida", code: "VALIDATION_ERROR" };
  }
  const hash = hashOnboardingToken(parsed.data.token);
  if (!consumeOnboardingRateLimit(hash)) {
    observeOnboarding(hash, "RATE_LIMITED", "rejected", startedAt);
    return { success: false, error: "Demasiadas solicitudes. Intenta más tarde.", code: "RATE_LIMITED" };
  }
  const { supabase, access } = await findAccess(parsed.data.token);
  if (!access || access.status === "revoked") {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  if (access.status === "completed") {
    observeOnboarding(hash, "ACCEPTED", "accepted", startedAt);
    return { success: true, data: { projectId: access.project_id, revision: access.revision } };
  }
  if (access.revision !== parsed.data.expectedRevision) {
    observeOnboarding(hash, "REVISION_CONFLICT", "rejected", startedAt);
    return { success: false, error: "El formulario cambió; recarga la página", code: "REVISION_CONFLICT" };
  }
  const [{ data: project }, { data: event }, { data: brief }] = await Promise.all([
    supabase.from("projects").select("id, status").eq("id", access.project_id).maybeSingle(),
    supabase.from("events").select("type, form_answers").eq("project_id", access.project_id).maybeSingle(),
    supabase.from("project_briefs").select("definition_id, definition_version, title, summary, content").eq("project_id", access.project_id).maybeSingle(),
  ]);
  if (!project || !event) return { success: false, error: "Completa la información del evento", code: "INCOMPLETE" };
  let commercial;
  try { commercial = await loadProjectCommercialAccess(supabase, access.project_id); }
  catch { return { success: false, error: "No pudimos verificar los servicios contratados", code: "COMMERCIAL_UNAVAILABLE" }; }
  const capabilities = commercial.onboardingCapabilities;
  const answers = EventFormAnswersSchema.safeParse(event.form_answers ?? {});
  if (!answers.success) return { success: false, error: "Revisa la información del evento", code: "INCOMPLETE" };
  const eventType = String(answers.data.type ?? event.type ?? "otro");
  if (commercial.production) {
    if (!commercial.catalogDesignId) return { success: false, error: "Novi debe confirmar el diseño seleccionado", code: "INCOMPLETE" };
    const issues = validateProductionAnswers(eventType, capabilities, answers.data, commercial.catalogDesignId);
    if (issues.length) return { success: false, error: `${issues[0].label}: ${issues[0].message}`, code: "INCOMPLETE" };
  } else {
    if (!brief) return { success: false, error: "Completa el brief", code: "INCOMPLETE" };
    const issues = validateWizardTree(eventType, capabilities, answers.data);
    if (eventType !== "xv" && issues.length) return { success: false, error: issues[0].message, code: "INCOMPLETE" };
    const def = resolveDefinition(brief.definition_id, brief.definition_version);
    const briefCheck = def && validateBriefSave({ title: brief.title, summary: brief.summary, ...(brief.content as Record<string, unknown>) }, def);
    if (!briefCheck || !briefCheck.valid) return { success: false, error: "Completa el brief", code: "INCOMPLETE" };
    if (eventType === "xv") {
      const readiness = evaluateXvReadiness({ answers: answers.data, brief: brief.content as Record<string, unknown>, capabilities });
      if (!readiness.readyForDesign) return { success: false, error: readiness.designBlockers[0].label, code: "INCOMPLETE" };
    }
  }
  const { data, error } = await supabase.rpc("complete_project_onboarding", { p_access_id: access.id, p_expected_revision: access.revision });
  if (error) {
    observeOnboarding(hash, "DB_ERROR", "rejected", startedAt);
    return { success: false, error: "No pudimos finalizar", code: "DB_ERROR" };
  }
  observeOnboarding(hash, "ACCEPTED", "accepted", startedAt);
  if (commercial.production) await saveAutomaticDraft(access.project_id);
  return { success: true, data: { projectId: data.project_id, revision: data.revision } };
}

export async function uploadProjectOnboardingAsset(formData: FormData): Promise<Result<{ id: string; filename: string }>> {
  const startedAt = Date.now();
  const token = String(formData.get("token") ?? "");
  const file = formData.get("file");
  if (!TokenSchema.safeParse(token).success) {
    observeOnboarding("invalid", "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  if (!(file instanceof File)) return { success: false, error: "Archivo inválido", code: "VALIDATION_ERROR" };
  const classification = classifyProjectAsset({ purpose: formData.get("purpose"), usageConsent: formData.get("usageConsent") });
  if (!classification.valid) return { success: false, error: "Indica el uso del archivo y autoriza las fotos destinadas a la invitación", code: "INVALID_CLASSIFICATION" };
  const hash = hashOnboardingToken(token);
  if (!consumeOnboardingRateLimit(hash)) {
    observeOnboarding(hash, "RATE_LIMITED", "rejected", startedAt);
    return { success: false, error: "Demasiadas solicitudes. Intenta más tarde.", code: "RATE_LIMITED" };
  }
  const validation = validateProjectAssetUpload(file);
  if (!validation.valid) {
    observeOnboarding(hash, "VALIDATION_ERROR", "rejected", startedAt);
    return { success: false, error: FILE_ERRORS[validation.reason], code: "VALIDATION_ERROR" };
  }
  const { supabase, access } = await findAccess(token);
  if (!access || access.status !== "active") {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  let commercial;
  try { commercial = await loadProjectCommercialAccess(supabase, access.project_id); }
  catch { return { success: false, error: "No pudimos verificar los servicios contratados", code: "COMMERCIAL_UNAVAILABLE" }; }
  if (commercial.catalogDesignId === "luz-de-gracia") return { success: false, error: "Este diseño no admite archivos de cliente.", code: "VALIDATION_ERROR" };
  const intent = formData.get("assetIntent");
  if (commercial.production && (classification.purpose !== "invitation" || !["hero", "gallery"].includes(String(intent)))) {
    return { success: false, error: "Selecciona una foto principal o de galería", code: "INVALID_CLASSIFICATION" };
  }
  if (intent === "gallery" && !commercial.entitlements.includes("gallery")) return { success: false, error: "La galería no está contratada", code: "VALIDATION_ERROR" };
  let approvedAlt = formData.get("approvedAlt");
  if (commercial.production && !approvedAlt) {
    const { data: event } = await supabase.from("events").select("form_answers").eq("project_id", access.project_id).maybeSingle();
    approvedAlt = photoDescription(event?.form_answers ?? {}, intent as "hero" | "gallery", Number(formData.get("displayOrder") ?? 0));
  }
  const semantic = normalizeProjectAssetIntent({ purpose: classification.purpose, usageConsentAt: classification.usageConsentAt, mimeType: file.type, assetIntent: intent, displayOrder: formData.get("displayOrder"), approvedAlt, approvedCaption: null, focalPoint: null, cropMode: null, audioTitle: null, audioArtist: null });
  if (!semantic.valid) return { success: false, error: "Revisa la descripción y la autorización de la foto", code: "VALIDATION_ERROR" };
  const operation = AssetOperationIdSchema.safeParse(formData.get("operationId"));
  if (!operation.success) return { success: false, error: "Identificador de carga inválido", code: "VALIDATION_ERROR" };
  const ext = file.name.split(".").pop() ?? "bin";
  const path = clientProjectAssetPath(access.project_id, operation.data, ext);
  const metadata = semantic.data;
  const projectId = access.project_id;
  const isHero = commercial.production && metadata.assetIntent === "hero";
  let limit: number = MAX_CLIENT_PROJECT_ASSETS;
  if (commercial.production) {
    await discardPendingUploads(supabase, projectId, (other) => other.id !== operation.data && (other.deleting || other.startedAt < Date.now() - STALLED_UPLOAD_MS));
    // A new main photo takes the place of the previous one, so for a moment both exist.
    if (isHero && (await supabase.from("project_assets").select("id").eq("project_id", projectId).eq("asset_intent", "hero").maybeSingle()).data) limit += 1;
  }
  let result = await uploadRecoverableAsset(supabase, {
    id: operation.data, project_id: projectId, storage_path: path, filename: file.name,
    mime_type: file.type, byte_size: file.size, purpose: classification.purpose,
    usage_consent_at: classification.usageConsentAt, asset_intent: isHero ? null : metadata.assetIntent,
    display_order: metadata.displayOrder, approved_alt: isHero ? null : metadata.approvedAlt,
  }, Buffer.from(await file.arrayBuffer()), limit);
  if (commercial.production && !result.success) await discardPendingUploads(supabase, projectId, (failed) => failed.id === operation.data);
  if (isHero && result.success) {
    const promoted = await promoteHeroAsset(supabase, projectId, operation.data, metadata.approvedAlt!);
    if (!promoted.success) result = promoted;
  }
  observeOnboarding(hash, result.success ? "ACCEPTED" : result.code, result.success ? "accepted" : "rejected", startedAt);
  return result;
}

export async function deleteProjectOnboardingAsset(input: unknown): Promise<Result<{ id: string }>> {
  const startedAt = Date.now();
  const parsed = z.object({ token: TokenSchema, assetId: z.string().uuid() }).strict().safeParse(input);
  if (!parsed.success) {
    const isTokenError = parsed.error.issues.some((i) => String(i.path[0]) === "token");
    if (isTokenError) {
      observeOnboarding("invalid", "NOT_FOUND", "rejected", startedAt);
      return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
    }
    return { success: false, error: "Solicitud inválida", code: "VALIDATION_ERROR" };
  }
  const hash = hashOnboardingToken(parsed.data.token);
  if (!consumeOnboardingRateLimit(hash)) {
    observeOnboarding(hash, "RATE_LIMITED", "rejected", startedAt);
    return { success: false, error: "Demasiadas solicitudes. Intenta más tarde.", code: "RATE_LIMITED" };
  }
  const { supabase, access } = await findAccess(parsed.data.token);
  if (!access || access.status !== "active") {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Enlace no disponible", code: "NOT_FOUND" };
  }
  const found = await findRecoverableAsset(supabase, access.project_id, parsed.data.assetId);
  if (!found.success) return found;
  const asset = found.data;
  if (!asset || asset.project_id !== access.project_id ||
      (asset.purpose !== null && !PROJECT_ASSET_PURPOSES.includes(asset.purpose as "invitation" | "reference"))) {
    observeOnboarding(hash, "NOT_FOUND", "rejected", startedAt);
    return { success: false, error: "Archivo no encontrado", code: "NOT_FOUND" };
  }
  let commercial;
  try { commercial = await loadProjectCommercialAccess(supabase, access.project_id); }
  catch { return { success: false, error: "No pudimos verificar los servicios contratados", code: "COMMERCIAL_UNAVAILABLE" }; }
  if ((asset.asset_intent === "gallery" && !commercial.entitlements.includes("gallery")) ||
      (asset.asset_intent === "audio" && !commercial.entitlements.includes("music"))) {
    return { success: false, error: "Este servicio no está habilitado", code: "VALIDATION_ERROR" };
  }
  if (!isCreativeAsset(access.project_id, asset)) {
    return { success: false, error: "Ruta inválida", code: "VALIDATION_ERROR" };
  }
  const result = await deleteRecoverableAsset(supabase, access.project_id, parsed.data.assetId);
  observeOnboarding(hash, result.success ? "ACCEPTED" : result.code, result.success ? "accepted" : "rejected", startedAt);
  return result;
}
