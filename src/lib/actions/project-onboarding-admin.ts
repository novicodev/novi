"use server";

import { designEligibilityError } from "@/lib/commercial/eligibility";
import { z } from "zod";
import { suggestEventSlug } from "@/lib/slug";
import { EventSlugSchema } from "@/lib/validation/event-slug";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { readOrderProject } from "@/lib/orders/orderReads";
import { generateOnboardingToken, hashOnboardingToken, onboardingPath } from "@/lib/onboarding/access";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import { OrderScopeSchema, OrderScopeInputSchema, paymentToStart, buildOrderSnapshot } from "@/lib/commercial/order";
import { DeliverySchema } from "@/lib/commercial/delivery";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { confirmationFailure, logConfirmationFailure } from "@/lib/commercial/confirmation-error";

const conversionIdentity = {
  requestId: z.uuid(),
  eventSlug: EventSlugSchema.optional(),
  expectedUpdatedAt: z.iso.datetime({ offset: true }),
  intakeRevision: z.number().int().nonnegative().optional(),
};
const ConversionSchema = OrderScopeSchema.safeExtend(conversionIdentity);
const ReplaySchema = OrderScopeInputSchema.partial({ variantSlug: true, delivery: true }).extend(conversionIdentity);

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

export async function convertServiceRequest(input: unknown): Promise<Result<{ projectId: string; slug?: string; onboardingPath?: string; existing: boolean }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const replay = ReplaySchema.safeParse(input);
  if (!replay.success) return { success: false, error: replay.error.issues[0].message, code: "VALIDATION_ERROR" };
  const supabase = createServiceRoleClient();
  const { data: prior, error: priorError } = await supabase.from("service_requests").select("project_id,event_type").eq("id", replay.data.requestId).maybeSingle();
  if (priorError || !prior) return { success: false, error: "No pudimos verificar la solicitud", code: "DB_ERROR" };
  if (prior?.project_id) {
    const { data: project, error: projectError } = await supabase.from("projects").select("order_id,catalog_design_id").eq("id", prior.project_id).maybeSingle();
    const { data: order, error: orderError } = project && !projectError
      ? await supabase.from("orders").select("commercial_snapshot,total,deposit_amount,confirmed_addons").eq("id", project.order_id).maybeSingle()
      : { data: null, error: projectError };
    const saved = order?.commercial_snapshot;
    const scope = replay.data;
    const total = scope.agreedTotal ?? saved?.calculatedTotal ?? order?.total;
    if (orderError || !order || project?.catalog_design_id !== scope.catalogDesignId
      || (saved && saved.design?.id !== scope.catalogDesignId)
      || JSON.stringify([...(order?.confirmed_addons ?? [])].sort()) !== JSON.stringify([...scope.confirmedAddonIds].sort())
      || total !== order.total || paymentToStart(total, scope.paymentMode, scope.customDeposit) !== order.deposit_amount
      || (saved && saved.payment?.mode !== scope.paymentMode)
      || (saved && total !== saved.calculatedTotal && (scope.adjustmentReason ?? null) !== saved.adjustmentReason)
      || (scope.variantSlug !== undefined && scope.variantSlug !== (saved?.variant?.id ?? null))
      || (scope.delivery && JSON.stringify(scope.delivery) !== JSON.stringify(DeliverySchema.safeParse(saved?.delivery).data))) {
      return { success: false, error: "El pedido confirmado difiere de esta revisión", code: "REVISION_CONFLICT" };
    }
    const { data, error } = await supabase.rpc("confirm_base_invitation_request", {
      p_request_id: scope.requestId, p_event_name: scope.eventName, p_catalog_design_id: scope.catalogDesignId,
      p_total: order.total, p_deposit: order.deposit_amount, p_confirmed_addons: scope.confirmedAddonIds,
      p_commercial_snapshot: saved, p_expected_updated_at: scope.expectedUpdatedAt, p_actor_user_id: gate.data.user_id,
      p_slug: scope.eventSlug ?? suggestEventSlug(scope.eventName),
    });
    if (error) logConfirmationFailure(error, { requestId: scope.requestId, design: scope.catalogDesignId, addons: scope.confirmedAddonIds, replay: true });
    return error ? { success: false, error: "El pedido confirmado difiere de esta revisión", code: "REVISION_CONFLICT" }
      : { success: true, data: { projectId: data.project_id, slug: data.slug, existing: true } };
  }
  const parsed = ConversionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message, code: "VALIDATION_ERROR" };
  const eventSlug = parsed.data.eventSlug ?? suggestEventSlug(parsed.data.eventName);
  const snapshot = buildOrderSnapshot({ eventName: parsed.data.eventName, catalogDesignId: parsed.data.catalogDesignId,
    confirmedAddonIds: parsed.data.confirmedAddonIds, variantSlug: parsed.data.variantSlug, delivery: parsed.data.delivery, agreedTotal: parsed.data.agreedTotal,
    adjustmentReason: parsed.data.adjustmentReason, paymentMode: parsed.data.paymentMode, customDeposit: parsed.data.customDeposit });
  const { data: draft, error: draftError } = await supabase.from("request_intakes").select("revision, form_answers, future_project_id, status").eq("request_id", parsed.data.requestId).maybeSingle();
  if (draftError) return { success: false, error: "Intake no disponible", code: "DB_ERROR" };
  // Use persisted facts, never a browser-supplied event or a historical quote.
  const eventTypes = [prior.event_type, ...(draft && draft.status !== "promoted" ? [String(draft.form_answers.type)] : [])];
  for (const eventType of eventTypes) {
    const error = designEligibilityError(parsed.data.catalogDesignId, parsed.data.variantSlug, eventType);
    if (error) return { success: false, error, code: "DESIGN_INELIGIBLE" };
  }
  if (draft && draft.status !== "promoted" && parsed.data.intakeRevision !== draft.revision) return { success: false, error: "El borrador cambió. Recarga y revisa antes de confirmar", code: "REVISION_CONFLICT" };
  const eventState = draft && draft.status !== "promoted" ? buildCorrectedEventState({
    eventType: String(draft.form_answers.type), templateKey: null, catalogDesignId: parsed.data.catalogDesignId,
    answers: draft.form_answers, capabilities: resolveCommercialAccess({}).onboardingCapabilities,
    eventIdentity: { name: parsed.data.eventName, slug: eventSlug },
  }) : null;
  const { data, error } = await supabase.rpc("confirm_base_invitation_request", {
    p_request_id: parsed.data.requestId, p_event_name: parsed.data.eventName, p_slug: eventSlug,
    p_catalog_design_id: parsed.data.catalogDesignId, p_actor_user_id: gate.data.user_id,
    p_total: snapshot.agreedTotal, p_deposit: snapshot.payment.amount,
    p_commercial_snapshot: snapshot,
    p_confirmed_addons: parsed.data.confirmedAddonIds, p_expected_updated_at: parsed.data.expectedUpdatedAt,
    p_intake_revision: parsed.data.intakeRevision ?? null,
    p_event_state: eventState ? { ...eventState, form_answers: draft!.form_answers } : null,
  });
  if (error) {
    logConfirmationFailure(error, { requestId: parsed.data.requestId, design: parsed.data.catalogDesignId, addons: parsed.data.confirmedAddonIds, replay: false });
    return { success: false, ...confirmationFailure(error) };
  }
  return { success: true, data: { projectId: data.project_id, slug: data.slug, existing: Boolean(data.existing) } };
}

export async function activateProjectOnboarding(input: unknown): Promise<Result<{ path?: string; revision: number }>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const parsed = z.object({ projectId: z.uuid(), expectedUpdatedAt: z.iso.datetime({ offset: true }), exceptionReason: z.string().trim().min(10).max(500).optional() }).strict().safeParse(input);
  if (!parsed.success) return { success: false, error: "Revisa la activación", code: "VALIDATION_ERROR" };
  const token = generateOnboardingToken();
  const { data, error } = await createServiceRoleClient().rpc("activate_paid_onboarding", {
    p_project_id: parsed.data.projectId, p_expected_updated_at: parsed.data.expectedUpdatedAt,
    p_token_hash: hashOnboardingToken(token), p_actor_user_id: gate.data.user_id,
    p_exception_reason: parsed.data.exceptionReason ?? null,
  });
  if (error) return { success: false, error: "Confirma alcance, precio y pago suficiente, o registra una excepción justificada. Recarga si el pedido cambió", code: "ACTIVATION_REQUIRED" };
  return { success: true, data: { revision: data.revision, path: data.existing || data.reused_token ? undefined : onboardingPath(token) } };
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

export async function createProjectOnboardingAccess(input: unknown): Promise<Result<{ path?: string; revision: number }>> {
  return activateProjectOnboarding(input);
}

export async function setInternalProjectGrant(input: unknown): Promise<Result<null>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  const { COMMERCIAL_ENTITLEMENT_IDS } = await import("@/lib/commercial/entitlements");
  const parsed = z.object({ projectId: z.uuid(), entitlement: z.enum(COMMERCIAL_ENTITLEMENT_IDS), enabled: z.boolean(), reason: z.string().trim().min(10).max(500) }).strict().safeParse(input);
  if (!parsed.success) return { success: false, error: "Revisa el permiso y el motivo", code: "VALIDATION_ERROR" };
  const { error } = await createServiceRoleClient().rpc("set_internal_project_grant", { p_project_id: parsed.data.projectId, p_entitlement: parsed.data.entitlement, p_enabled: parsed.data.enabled, p_reason: parsed.data.reason, p_actor_user_id: gate.data.user_id });
  return error ? { success: false, error: "El permiso contradice otros grants o le falta una dependencia", code: "VALIDATION_ERROR" } : { success: true, data: null };
}

/** Administrative evidence; canonical RPCs also preserve historical exceptions. */
export async function getProjectActivationEvidence(projectId: string): Promise<Result<import("@/lib/payments/activationProgress").ActivationEvidence>> {
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };
  if (!z.uuid().safeParse(projectId).success) return { success: false, error: "Proyecto inválido", code: "VALIDATION_ERROR" };
  const { data: project, error: projectError } = await readOrderProject(projectId);
  if (projectError || !project) return { success: false, error: "No pudimos consultar el proyecto. Recarga para verificar el acceso.", code: "DB_ERROR" };
  const order = project.orders;
  const sb = createServiceRoleClient();
  const [requests, ready, guests] = await Promise.all([
    sb.from("service_requests").select("status,requested_addons").eq("project_id", projectId),
    sb.rpc("onboarding_commercial_ready", { p_project_id: projectId }),
    sb.rpc("private_guest_management_allowed", { p_slug: project.slug }),
  ]);
  if (!order || requests.error || ready.error || guests.error || typeof ready.data !== "boolean" || typeof guests.data !== "boolean") {
    return { success: false, error: "No pudimos verificar la condición comercial y los accesos. Recarga antes de operar.", code: "DB_ERROR" };
  }
  return { success: true, data: {
    total: order.total, deposit: order.deposit_amount, cancelled: order.status === "cancelled",
    confirmedAddons: order.confirmed_addons, orderUpdatedAt: order.updated_at,
    accepted: (requests.data ?? []).some((request) => ["converted", "in-production", "delivered"].includes(request.status)),
    requestedAddons: requests.data?.length ? [...new Set(requests.data.flatMap((request) => request.requested_addons ?? []))] : null,
    ready: ready.data, guestAllowed: guests.data,
  } };
}
