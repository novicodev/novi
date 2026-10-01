"use server";

import { z } from "zod";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { generateOnboardingToken, hashOnboardingToken, onboardingPath } from "@/lib/onboarding/access";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import { ProjectModeSchema } from "@/lib/project-mode";
import { portfolioFamilySlugs } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ENTITLEMENT_IDS, resolveCommercialAccess } from "@/lib/commercial/entitlements";

import { COMMERCIAL_ADDONS, CommercialAddonSelectionSchema, grantsForConfirmedAddons } from "@/lib/commercial/addons";

const ConversionSchema = z.object({
  requestId: z.uuid(),
  packageId: z.uuid(),
  projectMode: ProjectModeSchema.default("shared-runtime"),
  templateId: z.uuid().optional(),
  eventName: z.string().trim().min(2).max(100),
  catalogDesignId: z.enum(portfolioFamilySlugs).optional(),
  agreedTotal: z.number().finite().nonnegative().max(1000000000).nullable().optional(),
  confirmedAddonIds: CommercialAddonSelectionSchema.default([]),
  projectGrants: z.array(z.object({ entitlement: z.enum(COMMERCIAL_ENTITLEMENT_IDS), source: z.enum(["addon", "manual-grant"]) }).strict()).max(14).default([]),
}).strict().superRefine((value, ctx) => {
  const addonEntitlements = new Set(COMMERCIAL_ADDONS.flatMap((addon) => addon.entitlements));
  if (value.projectGrants.some((grant) => grant.source === "addon" && !addonEntitlements.has(grant.entitlement))) {
    ctx.addIssue({ code: "custom", path: ["projectGrants"], message: "El servicio no pertenece al catálogo de addons aprobado" });
  }

  if (value.projectMode === "shared-runtime" && value.templateId) {
    ctx.addIssue({ code: "custom", path: ["templateId"], message: "Shared Runtime projects cannot select a template" });
  }
  if (value.projectMode === "legacy-template" && !value.templateId) {
    ctx.addIssue({ code: "custom", path: ["templateId"], message: "Template ID is required for legacy projects" });
  }
});

type Result<T> = { success: true; data: T } | { success: false; error: string; code: string };

export interface ProjectOnboardingAccessRow {
  status: string;
  revision: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  revoked_at: string | null;
  rotated_at: string | null;
}

export async function getProjectOnboardingAccess(projectId: string): Promise<Result<ProjectOnboardingAccessRow | null>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  if (!z.uuid().safeParse(projectId).success) return { success: false, error: "Invalid project", code: "VALIDATION_ERROR" };
  const { data, error } = await createServiceRoleClient().from("project_onboarding_access").select("status, revision, last_used_at, created_at, updated_at, completed_at, revoked_at, rotated_at").eq("project_id", projectId).maybeSingle();
  return error ? { success: false, error: error.message, code: "DB_ERROR" } : { success: true, data: data as ProjectOnboardingAccessRow | null };
}

export async function convertServiceRequest(input: unknown): Promise<Result<{ projectId: string; onboardingPath?: string; existing: boolean }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const parsed = ConversionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  const projectGrants = [...parsed.data.projectGrants, ...grantsForConfirmedAddons(parsed.data.confirmedAddonIds)];
  const token = generateOnboardingToken();
  const supabase = createServiceRoleClient();
  if (parsed.data.projectMode === "shared-runtime") {
    const [{ data: request }, { data: pkg }] = await Promise.all([
      supabase.from("service_requests").select("catalog_design_id, project_id, intake_state").eq("id", parsed.data.requestId).maybeSingle(),
      supabase.from("packages").select("capabilities").eq("id", parsed.data.packageId).maybeSingle(),
    ]);
    if (request?.project_id) return { success: true, data: { projectId: request.project_id, existing: true } };
    const catalogDesignId = request?.catalog_design_id ?? parsed.data.catalogDesignId;
    if (!catalogDesignId) return { success: false, error: "Confirma el diseño del catálogo antes de crear el proyecto", code: "VALIDATION_ERROR" };
    if (request?.catalog_design_id && parsed.data.catalogDesignId && request.catalog_design_id !== parsed.data.catalogDesignId) return { success: false, error: "El diseño elegido está fijado", code: "VALIDATION_ERROR" };
    const effective = resolveCommercialAccess({ packageCapabilities: pkg?.capabilities ?? [], projectGrants });
    if (!pkg || effective.issues.length) return { success: false, error: "Revisa el paquete y los servicios adicionales", code: "VALIDATION_ERROR" };
    if (request?.intake_state) {
      if (request.intake_state !== "submitted") return { success: false, error: "El cliente debe enviar el intake antes de confirmar", code: "INVALID_STATE" };
      const { data: draft, error: draftError } = await supabase.from("request_intakes").select("revision, form_answers, future_project_id").eq("request_id", parsed.data.requestId).single();
      if (draftError || !draft) return { success: false, error: "Intake no disponible", code: "DB_ERROR" };
      const eventState = buildCorrectedEventState({
        eventType: String(draft.form_answers.type), templateKey: null,
        answers: draft.form_answers, capabilities: effective.onboardingCapabilities,
        eventIdentity: { name: parsed.data.eventName, slug: `evento-${draft.future_project_id.replaceAll("-", "")}` },
      });
      const { data, error } = await supabase.rpc("confirm_request_intake", {
        p_request_id: parsed.data.requestId, p_package_id: parsed.data.packageId,
        p_event_name: parsed.data.eventName, p_actor_user_id: gate.data.user_id,
        p_grants: projectGrants, p_agreed_total: parsed.data.agreedTotal ?? null,
        p_revision: draft.revision, p_event_state: { ...eventState, form_answers: draft.form_answers },
      });
      if (error) return { success: false, error: "No pudimos confirmar el intake", code: "DB_ERROR" };
      return { success: true, data: { projectId: data.project_id, existing: Boolean(data.existing) } };
    }
    const { data, error } = await supabase.rpc("convert_catalog_request_to_project", {
      p_request_id: parsed.data.requestId, p_package_id: parsed.data.packageId, p_event_name: parsed.data.eventName,
      p_token_hash: hashOnboardingToken(token), p_actor_user_id: gate.data.user_id,
      p_catalog_design_id: catalogDesignId, p_project_grants: projectGrants,
    });
    if (error) return { success: false, error: "No pudimos crear el proyecto", code: "DB_ERROR" };
    return { success: true, data: { projectId: data.project_id, existing: Boolean(data.existing), onboardingPath: data.existing ? undefined : onboardingPath(token) } };
  }
  const { data, error } = await supabase.rpc("convert_service_request_to_project", {
    p_request_id: parsed.data.requestId,
    p_package_id: parsed.data.packageId,
    p_template_id: parsed.data.templateId ?? null,
    p_project_mode: parsed.data.projectMode,
    p_event_name: parsed.data.eventName,
    p_token_hash: hashOnboardingToken(token),
    p_actor_user_id: gate.data.user_id,
  });
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  const result = data as { project_id: string; existing?: boolean };
  return {
    success: true,
    data: {
      projectId: result.project_id,
      existing: Boolean(result.existing),
      onboardingPath: result.existing ? undefined : onboardingPath(token),
    },
  };
}

const AccessSchema = z.object({ projectId: z.uuid(), expectedRevision: z.number().int().nonnegative().optional() }).strict();

async function mutateAccess(input: unknown, mode: "reopen" | "revoke" | "rotate"): Promise<Result<{ path?: string; revision: number }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const parsed = AccessSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  const supabase = createServiceRoleClient();
  const { data: current, error: readError } = await supabase.from("project_onboarding_access")
    .select("id, status, revision").eq("project_id", parsed.data.projectId).maybeSingle();
  if (readError || !current) return { success: false, error: "Onboarding access not found", code: "NOT_FOUND" };
  if (parsed.data.expectedRevision !== undefined && current.revision !== parsed.data.expectedRevision) {
    return { success: false, error: "Onboarding changed; reload and try again", code: "REVISION_CONFLICT" };
  }
  const revision = current.revision + 1;
  const now = new Date().toISOString();
  let path: string | undefined;
  const values: Record<string, unknown> = { revision, updated_at: now };
  if (mode === "reopen") {
    if (current.status !== "completed") return { success: false, error: "Only completed onboarding can be reopened", code: "INVALID_STATE" };
    Object.assign(values, { status: "active", reopened_at: now, completed_at: null });
  } else if (mode === "revoke") {
    if (current.status !== "active") return { success: false, error: "Only active onboarding can be revoked", code: "INVALID_STATE" };
    Object.assign(values, { status: "revoked", revoked_at: now });
  } else {
    const token = generateOnboardingToken();
    path = onboardingPath(token);
    Object.assign(values, { token_hash: hashOnboardingToken(token), status: "active", rotated_at: now, revoked_at: null, completed_at: null });
  }
  const { data, error } = await supabase.from("project_onboarding_access").update(values)
    .eq("id", current.id).eq("revision", current.revision).select("revision").maybeSingle();
  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  if (!data) return { success: false, error: "Onboarding changed; reload and try again", code: "REVISION_CONFLICT" };
  return { success: true, data: { path, revision } };
}

export async function reopenProjectOnboarding(input: unknown) { return mutateAccess(input, "reopen"); }
export async function revokeProjectOnboarding(input: unknown) { return mutateAccess(input, "revoke"); }
export async function rotateProjectOnboarding(input: unknown) { return mutateAccess(input, "rotate"); }

export async function createProjectOnboardingAccess(input: unknown): Promise<Result<{ path: string; revision: number }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const parsed = AccessSchema.extend({ catalogDesignId: z.enum(portfolioFamilySlugs).optional() }).safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  const token = generateOnboardingToken();
  const supabase = createServiceRoleClient();
  const { data: project, error: projectError } = await supabase.from("projects").select("project_mode, onboarding_flow, catalog_design_id").eq("id", parsed.data.projectId).maybeSingle();
  if (projectError || !project) return { success: false, error: "Proyecto no disponible", code: "NOT_FOUND" };
  if (project.project_mode === "shared-runtime") {
    const designId = project.catalog_design_id ?? parsed.data.catalogDesignId;
    if (!designId) return { success: false, error: "Confirma el diseño del catálogo antes de generar el enlace", code: "VALIDATION_ERROR" };
    const { data, error } = await supabase.rpc("issue_catalog_onboarding_access", { p_project_id: parsed.data.projectId, p_catalog_design_id: designId, p_token_hash: hashOnboardingToken(token), p_actor_user_id: gate.data.user_id });
    if (error) return { success: false, error: error.code === "23505" ? "Onboarding access already exists" : "No pudimos generar el enlace", code: error.code === "23505" ? "ACCESS_EXISTS" : "DB_ERROR" };
    return { success: true, data: { path: onboardingPath(token), revision: data.revision } };
  }
  const { data, error } = await supabase.from("project_onboarding_access").insert({ project_id: parsed.data.projectId, token_hash: hashOnboardingToken(token), issued_by: gate.data.user_id }).select("revision").single();
  if (error) return { success: false, error: error.code === "23505" ? "Onboarding access already exists" : error.message, code: error.code === "23505" ? "ACCESS_EXISTS" : "DB_ERROR" };
  return { success: true, data: { path: onboardingPath(token), revision: data.revision } };
}
