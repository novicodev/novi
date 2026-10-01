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
import { hashRequestValue } from "@/lib/service-requests";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { isValidTemplateId } from "@/templates/registry";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import { dropSupersededAnswers, resolveFormDefinition } from "@/lib/onboarding/filter";
import { validateWizardTree } from "@/lib/onboarding/wizard";
import {
  buildCorrectedEventState,
  resolveProjectEventTemplateKey,
  resolveServerOnboardingAnswers,
} from "@/lib/onboarding/correction";
import type { InvitationConfig } from "@/lib/validation/invitation";
import type { AnswersTree } from "@/lib/onboarding/types";
import {
  buildProjectDraftRpcParams,
  CreateProjectDraftSchema,
  fingerprintSource,
  isLoopbackUrl,
  normalizeCreateProjectDraftInput,
} from "@/lib/validation/project";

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

// ── WU-5/WU-1: createProjectDraft (sprint1-sales-machine + event-onboarding) ─
// Public sales intake. Reuses submitServiceRequest's private-first safeguards
// (idempotency hash, rate-limit, honeypot), the local-stack guard, validates
// the definition_ref against the template registry (app-side enum, no FK),
// runs the pure answer transforms server-side and calls the SECURITY INVOKER
// RPC create_project_draft v2 ONLY via the service-role client (bypassrls) —
// never the anon/browser client. Answers-only since Slice 2 (the legacy
// `event`+`invitationConfig` branch and ProjectForm were removed together).

export type CreateProjectDraftResult =
  | { success: true; data: { projectId: string; slug: string; secureDraftLink: string } }
  | { success: false; code: string; error: string };

const DEFAULT_RATE_LIMIT_MAX = 3;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 600;

/** Local-stack guard (private-first): refuses hosted URLs and foreign stacks. */
async function assertLocalNoviStack(): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !isLoopbackUrl(url)) {
    throw new Error("createProjectDraft is restricted to the local Novi stack");
  }
  const supabase = createServiceRoleClient();
  const { error } = await supabase
    .from("service_requests")
    .select("id", { head: true, count: "exact" })
    .limit(1);
  // 42501/ok = the novi table exists (identity proven); PGRST205 = foreign stack.
  if (error && error.code === "PGRST205") {
    throw new Error("createProjectDraft: foreign stack (no service_requests identity)");
  }
}

function rateLimitConfig(): { maxRequests: number; windowSeconds: number } | null {
  const readPositiveInt = (name: string, fallback: number, max: number) => {
    const raw = process.env[name]?.trim();
    if (!raw) return fallback;
    if (!/^\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value > 0 && value <= max ? value : null;
  };
  const maxRequests = readPositiveInt("PROJECT_DRAFT_RATE_LIMIT_MAX", DEFAULT_RATE_LIMIT_MAX, 100);
  const windowSeconds = readPositiveInt("PROJECT_DRAFT_RATE_LIMIT_WINDOW_SECONDS", DEFAULT_RATE_LIMIT_WINDOW_SECONDS, 86_400);
  return maxRequests === null || windowSeconds === null ? null : { maxRequests, windowSeconds };
}

export async function createProjectDraft(input: unknown): Promise<CreateProjectDraftResult> {
  const parsed = CreateProjectDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, code: "VALIDATION_ERROR", error: "Revisa los campos del formulario." };
  }
  const request = normalizeCreateProjectDraftInput(parsed.data);
  if (request.honeypot) {
    return { success: false, code: "ABUSE_REJECTED", error: "Solicitud rechazada." };
  }

  // Canonical branch (answers-only since Slice 2): validate the full answers
  // tree against the registry-derived permissive schema (D6) BEFORE any
  // guard/DB work. The schema is already enforced by the zod object at parse
  // time — this re-validation is the explicit final-validation re-run the spec
  // requires (wizard state ≠ persisted truth; re-runs before create).
  const answersParsed = EventFormAnswersSchema.safeParse(request.answers);
  if (!answersParsed.success) {
    return { success: false, code: "VALIDATION_ERROR", error: "Revisa los campos del formulario." };
  }

  // WU-3 trust boundary (review carry): canonicalize the tree at the SERVER —
  // strip superseded base answers (e.g. `celebrant` when a boda tree also
  // carries `coupleNames`) so the PERSISTED form_answers is canonical even for
  // a client that submits both. The transform precedence already resolves it;
  // this is defense-in-depth (ADR-0008 invariant 1).
  const submittedType = typeof answersParsed.data.type === "string" ? answersParsed.data.type : "otro";
  request.answers = dropSupersededAnswers(submittedType, answersParsed.data);

  // PR-3 review hardening (H1): the required pass is enforced SERVER-SIDE.
  // The permissive EventFormAnswersSchema never blocks (D6) and the wizard's
  // client-side validateWizardTree is not the enforcement point for a
  // hostile/legacy caller — boda protagonists are REQUIRED (user decision).
  // Capabilities are passed as NONE: no registry field is both capability-
  // gated AND required today, so this enforces exactly the ungated required
  // set and hidden fields never block (public R4) without a package read.
  const requiredIssues = validateWizardTree(submittedType, [], request.answers);
  if (requiredIssues.length > 0) {
    return { success: false, code: "VALIDATION_ERROR", error: "Revisa los campos del formulario." };
  }

  // Re-resolve the trusted route from start. Any submitted activePath is
  // intentionally ignored, while known answers outside the route are rejected
  // before rate-limit consumption, transforms, or the RPC.
  try {
    request.answers = resolveServerOnboardingAnswers({
      definition: resolveFormDefinition(submittedType, []),
      answers: request.answers,
      definitionVersion: request.definitionVersion,
    }).answers;
  } catch (error) {
    return {
      success: false,
      code: "INVALID_ROUTE",
      error: error instanceof Error ? error.message : "Ruta de onboarding inválida.",
    };
  }

  let idempotencyHash: string;
  try {
    idempotencyHash = hashRequestValue(request.idempotencyKey);
  } catch {
    return { success: false, code: "CONFIGURATION_ERROR", error: "No pudimos procesar la solicitud." };
  }
  const limits = rateLimitConfig();
  if (!limits) {
    return { success: false, code: "CONFIGURATION_ERROR", error: "No pudimos procesar la solicitud." };
  }

  try {
    await assertLocalNoviStack();
  } catch {
    return { success: false, code: "GUARD_REJECTED", error: "No pudimos procesar la solicitud." };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, code: "CONFIGURATION_ERROR", error: "No pudimos procesar la solicitud." };
  }

  // App-side enum: validate the template row's definition_ref against the registry.
  const { data: templateRow, error: templateError } = await supabase
    .from("templates")
    .select("definition_ref")
    .eq("id", request.templateId)
    .maybeSingle();
  if (templateError) {
    return { success: false, code: "DB_ERROR", error: "No pudimos procesar la solicitud." };
  }
  if (!templateRow || !isValidTemplateId(templateRow.definition_ref)) {
    return { success: false, code: "INVALID_TEMPLATE", error: "Plantilla no disponible." };
  }
  if (request.definitionId && request.definitionId !== templateRow.definition_ref) {
    return { success: false, code: "INVALID_DEFINITION", error: "Definición de onboarding no disponible." };
  }

  const fingerprint = hashRequestValue(fingerprintSource(request, idempotencyHash));
  let allowed: boolean | null = null;
  try {
    const { data, error } = await supabase.rpc("consume_service_request_rate_limit", {
      p_fingerprint_hash: fingerprint,
      p_window_seconds: limits.windowSeconds,
      p_max_requests: limits.maxRequests,
    });
    if (error) throw error;
    allowed = data;
  } catch {
    allowed = null;
  }
  if (allowed === null) {
    return { success: false, code: "DB_ERROR", error: "No pudimos procesar la solicitud." };
  }
  if (!allowed) {
    return { success: false, code: "RATE_LIMITED", error: "Demasiadas solicitudes. Intenta más tarde." };
  }

  // The canonical path merges the answers over the SELECTED template's
  // defaultConfig (server-side pure transforms — the ONLY writer of the
  // derived projection, ADR-0008 invariant 2). Answers-only since Slice 2.
  const template = getTemplate(templateRow.definition_ref);
  const templateDefaultConfig = template?.defaultConfig ?? basicDefaultConfig;

  // Strict boundary: the hydrated/derived blob must be a valid InvitationConfig.
  const rpcParams = buildProjectDraftRpcParams(request, templateDefaultConfig);
  const configParsed = InvitationConfigSchema.safeParse(rpcParams.p_invitation_config);
  if (!configParsed.success) {
    return { success: false, code: "VALIDATION_ERROR", error: "Configuración de invitación inválida." };
  }

  const { data, error } = await supabase.rpc("create_project_draft", rpcParams);
  if (error) {
    return { success: false, code: "DB_ERROR", error: "No pudimos procesar la solicitud." };
  }
  const out = data as { project_id: string; slug: string };
  return {
    success: true,
    data: { projectId: out.project_id, slug: out.slug, secureDraftLink: `/${out.slug}` },
  };
}

// ── WU-3 (Slice 3): correctProjectEventAnswers — admin correction surface ───
// The admin corrects a PROJECT event from the INPUT side: view the original
// `form_answers`, correct structured/answers data, and re-derive
// `invitation_config` through the SAME pure transforms (unidirectional,
// deterministic sync `form_answers → transform → invitation_config`, ADR-0008
// invariant 3). `invitation_config` is NEVER hand-edited here — the transform
// is the ONLY writer of the derived projection (no second editor). Legacy
// events (project_id NULL) keep the existing editor flow and are refused.

export async function correctProjectEventAnswers(
  eventId: string,
  answers: unknown,
): Promise<ActionResult<{ form_answers: AnswersTree; invitation_config: InvitationConfig }>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) {
    return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };
  }

  // Re-read the row at the trust boundary (never trust client-derived state):
  // the event + its project join (template fallback source). The join
  // `projects.template_id → templates.definition_ref` is the fallback for
  // pre-fix rows whose `events.template` is stale (design D8 / RPC fix).
  const { data: event, error: fetchError } = await supabase
    .from("events")
    .select(
      "id, slug, name, type, template, project_id, projects(template_id, templates(definition_ref))",
    )
    .eq("id", eventId)
    .maybeSingle();

  if (fetchError) {
    return { success: false, error: "No pudimos cargar el evento.", code: "DB_ERROR" };
  }
  if (!event) {
    return { success: false, error: "Evento no encontrado.", code: "NOT_FOUND" };
  }
  // Legacy events keep the admin editor — the correction surface is for the
  // commercial project flow only (branch in edit/page.tsx on project_id).
  if (!event.project_id) {
    return {
      success: false,
      error: "Este evento no pertenece a un proyecto comercial.",
      code: "NOT_PROJECT_EVENT",
    };
  }

  const answersParsed = EventFormAnswersSchema.safeParse(answers);
  if (!answersParsed.success) {
    return { success: false, error: "Revisa las respuestas corregidas.", code: "VALIDATION_ERROR" };
  }
  const submittedType = typeof answersParsed.data.type === "string" ? answersParsed.data.type : null;
  const eventType = submittedType ?? event.type ?? "otro";

  // Trust-boundary canonicalization (review carry): strip superseded base
  // answers so the PERSISTED tree is canonical (defense-in-depth — the
  // transform precedence inside buildCorrectedEventState already resolves it).
  const canonicalAnswers = dropSupersededAnswers(eventType, answersParsed.data);

  // PR-3 review hardening (H1): the required pass is enforced SERVER-SIDE.
  // The permissive EventFormAnswersSchema never blocks (D6) and the correction
  // form is `noValidate` (native HTML validation off) — an admin could persist
  // a boda with empty/absent coupleNames and protagonists would silently fall
  // to the template default. The action re-runs the SAME validateWizardTree
  // the wizard uses before writes, with the project's effective commercial
  // access so correction cannot discard fields enabled by purchased addons.
  let commercial;
  try { commercial = await loadProjectCommercialAccess(createServiceRoleClient(), event.project_id); }
  catch { return { success: false, error: "No pudimos verificar los servicios contratados.", code: "DB_ERROR" }; }
  const capabilities = commercial.onboardingCapabilities;
  const requiredIssues = validateWizardTree(eventType, capabilities, canonicalAnswers);
  if (requiredIssues.length > 0) {
    return {
      success: false,
      error: requiredIssues.map((issue) => `${issue.path}: ${issue.message}`).join(" · "),
      code: "VALIDATION_ERROR",
    };
  }

  try {
    const resolved = resolveServerOnboardingAnswers({
      definition: resolveFormDefinition(eventType, capabilities),
      answers: canonicalAnswers,
    });
    Object.assign(canonicalAnswers, resolved.answers);
    for (const key of Object.keys(canonicalAnswers)) {
      if (!(key in resolved.answers)) delete canonicalAnswers[key];
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Ruta de onboarding inválida.",
      code: "INVALID_ROUTE",
    };
  }

  // Template: events.template (RPC fix) with the join fallback for pre-fix rows.
  const templateKey = resolveProjectEventTemplateKey({
    eventTemplate: event.template,
    projectTemplateRef:
      (event.projects as { templates?: { definition_ref?: string | null } | null } | null)
        ?.templates?.definition_ref ?? null,
  });

  const state = buildCorrectedEventState({
    eventType,
    templateKey,
    answers: canonicalAnswers,
    eventIdentity: { name: event.name, slug: event.slug },
    capabilities,
  });

  // Strict boundary: the re-derived projection must be a valid InvitationConfig.
  const configParsed = InvitationConfigSchema.safeParse(state.invitation_config);
  if (!configParsed.success) {
    return {
      success: false,
      error: "Configuración de invitación inválida.",
      code: "VALIDATION_ERROR",
    };
  }

  // ONE atomic UPDATE writing the INPUT (form_answers + structured columns)
  // and the re-derived OUTPUT together — the transform is the only writer of
  // invitation_config (invitation-editor R1.3 / no manual double-write).
  const { error: updateError } = await supabase
    .from("events")
    .update({
      form_answers: state.form_answers,
      celebrant: state.celebrant,
      date: state.date,
      time: state.time,
      location: state.location,
      invitation_config: state.invitation_config,
    })
    .eq("id", eventId);

  if (updateError) {
    return { success: false, error: "No pudimos guardar la corrección.", code: "DB_ERROR" };
  }

  return {
    success: true,
    data: { form_answers: state.form_answers, invitation_config: state.invitation_config },
  };
}
