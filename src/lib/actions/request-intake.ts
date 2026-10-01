"use server";

import { headers } from "next/headers";
import { availablePortfolioDemos } from "@/lib/portfolio/catalog";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { hashRequestValue } from "@/lib/service-requests";
import { hashOnboardingToken } from "@/lib/onboarding/access";
import { submitServiceRequest } from "./service-requests";
import { ServiceRequestSchema } from "@/lib/validation/service-request";
import { mergeRequestIntakeSection, requestIntakeIssues, REQUEST_INTAKE_INPUTS } from "@/lib/onboarding/request-intake";
import { productionSteps } from "@/lib/onboarding/production";
import { matchesIntakeImageSignature } from "@/lib/storage/intake-image";
import { PROJECT_ASSETS_BUCKET, validateProjectAssetUpload, normalizeProjectAssetIntent } from "@/lib/storage/project-assets";
import type { AnswersTree } from "@/lib/onboarding/types";

type Result<T> = { success: true; data: T } | { success: false; error: string; code: string };
const fail = (code = "UNAVAILABLE"): Result<never> => ({ success: false, error: code === "REVISION_CONFLICT" ? "El formulario cambió. Recarga para continuar." : "No pudimos completar la operación.", code });
const Token = z.string().regex(/^[a-f0-9]{64}$/);

async function context(token: string) {
  if (!Token.safeParse(token).success) return null;
  const supabase = createServiceRoleClient();
  const hash = hashOnboardingToken(token);
  // Distributed limiter; invalid tokens are also bounded. Fail closed.
  const limited = await supabase.rpc("consume_service_request_rate_limit", { p_fingerprint_hash: hashRequestValue(`intake:${hash}`), p_window_seconds: 60, p_max_requests: 30 });
  if (limited.error || !limited.data) return null;
  const { data: draft, error } = await supabase.from("request_intakes").select("request_id, future_project_id, status, expires_at, revision, current_step, form_answers").eq("token_hash", hash).maybeSingle();
  if (error || !draft || draft.status === "revoked" || (draft.status !== "promoted" && Date.parse(draft.expires_at) <= Date.now())) return null;
  return { supabase, draft, hash };
}

export async function beginRequestIntake(input: unknown): Promise<Result<{ path: string }>> {
  const parsed = ServiceRequestSchema.safeParse(input);
  if (!parsed.success || !(parsed.data.familySlug ?? parsed.data.designSlug) || !parsed.data.requestedPackageId) return fail("VALIDATION_ERROR");
  const family = availablePortfolioDemos.find((item) => item.slug === (parsed.data.familySlug ?? parsed.data.designSlug));
  if (!family || !family.requestEventTypes.includes(parsed.data.eventType)) return fail("VALIDATION_ERROR");
  const supabase = createServiceRoleClient();
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-vercel-forwarded-for") ?? requestHeaders.get("x-forwarded-for") ?? "unknown";
  for (const [fingerprint, max] of [[`intake-ip:${ip.split(",")[0].trim()}`, 20], ["intake-global", 500]] as const) {
    const limit = await supabase.rpc("consume_service_request_rate_limit", { p_fingerprint_hash: hashRequestValue(fingerprint), p_window_seconds: 86400, p_max_requests: max });
    if (limit.error || !limit.data) return fail("RATE_LIMITED");
  }
  const submitted = await submitServiceRequest(parsed.data);
  if (!submitted.success) return submitted;
  // The browser generates a 244-bit idempotency key once; deterministic access
  // survives a lost response without retaining plaintext tokens in the DB.
  const token = hashRequestValue(`request-intake:${parsed.data.idempotencyKey}`);
  const { error } = await createServiceRoleClient().rpc("begin_request_intake", { p_idempotency_hash: hashRequestValue(parsed.data.idempotencyKey), p_token_hash: hashOnboardingToken(token) });
  return error ? fail() : { success: true, data: { path: `/request/start/${token}` } };
}

export async function getRequestIntake(token: string) {
  const ctx = await context(token);
  if (!ctx) return fail();
  const { supabase, draft } = ctx;
  if (draft.status === "promoted") return { success: true as const, data: { promoted: true as const } };
  const [{ data: request, error }, { data: assets, error: assetError }] = await Promise.all([
    supabase.from("service_requests").select("public_ref, catalog_design_id, event_type, requested_addons, requested_package_id").eq("id", draft.request_id).single(),
    supabase.from("request_intake_assets").select("id, filename, status").eq("request_id", draft.request_id),
  ]);
  if (error || assetError || !request) return fail();
  return { success: true as const, data: { promoted: false as const, submitted: draft.status === "submitted", reference: request.public_ref, requestedPackageId: request.requested_package_id as string, requestedAddons: request.requested_addons as string[],
    initial: { access: { revision: draft.revision, current_step: draft.current_step }, event: { type: request.event_type, form_answers: draft.form_answers }, assets: (assets ?? []).map((asset) => ({ id: asset.id, filename: asset.filename, asset_intent: "hero", status: asset.status })), capabilities: REQUEST_INTAKE_INPUTS, entitlements: [], catalogDesignId: request.catalog_design_id } } };
}

const Save = z.object({ token: Token, expectedRevision: z.number().int().nonnegative(), currentStep: z.enum(productionSteps as [string, ...string[]]), sectionId: z.string().optional(), answers: z.record(z.string(), z.unknown()).optional() }).strict();
export async function saveRequestIntakeCheckpoint(input: unknown): Promise<Result<{ revision: number }>> {
  const parsed = Save.safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR");
  const ctx = await context(parsed.data.token);
  if (!ctx || ctx.draft.status !== "active") return fail();
  let answers = ctx.draft.form_answers as AnswersTree;
  try {
    if (parsed.data.answers) answers = mergeRequestIntakeSection(String(answers.type), answers, parsed.data.sectionId ?? "", parsed.data.answers);
  } catch { return fail("VALIDATION_ERROR"); }
  const { data, error } = await ctx.supabase.rpc("save_request_intake", { p_token_hash: ctx.hash, p_revision: parsed.data.expectedRevision, p_answers: answers, p_step: parsed.data.currentStep });
  return error ? fail(error.message.includes("Revision conflict") ? "REVISION_CONFLICT" : "UNAVAILABLE") : { success: true, data: { revision: data as number } };
}

export async function completeRequestIntake(input: unknown): Promise<Result<{ revision: number }>> {
  const parsed = Save.pick({ token: true, expectedRevision: true }).safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR");
  const ctx = await context(parsed.data.token);
  if (!ctx) return fail();
  const answers = ctx.draft.form_answers as AnswersTree;
  if (requestIntakeIssues(String(answers.type), answers).length) return fail("INCOMPLETE");
  const { data, error } = await ctx.supabase.rpc("save_request_intake", { p_token_hash: ctx.hash, p_revision: parsed.data.expectedRevision, p_answers: answers, p_step: "revisar", p_submit: true });
  return error ? fail() : { success: true, data: { revision: data as number } };
}

export async function uploadRequestIntakeAsset(form: FormData): Promise<Result<{ id: string; filename: string }>> {
  const token = form.get("token"); const file = form.get("file"); const alt = form.get("approvedAlt");
  if (typeof token !== "string" || !(file instanceof File) || form.get("usageConsent") !== "true" || form.get("assetIntent") !== "hero" || typeof alt !== "string" || !alt.trim() || alt.length > 300 || /[<>]/.test(alt)) return fail("VALIDATION_ERROR");
  if (!validateProjectAssetUpload(file).valid || !["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)) return fail("VALIDATION_ERROR");
  if (!matchesIntakeImageSignature(file.type, new Uint8Array(await file.slice(0, 12).arrayBuffer()))) return fail("VALIDATION_ERROR");
  const intent = normalizeProjectAssetIntent({ purpose: "invitation", usageConsentAt: new Date().toISOString(), mimeType: file.type, assetIntent: "hero", approvedAlt: alt, displayOrder: null, approvedCaption: null, focalPoint: null, cropMode: null, audioTitle: null, audioArtist: null });
  if (!intent.valid) return fail("VALIDATION_ERROR");
  const ctx = await context(token);
  if (!ctx || ctx.draft.status !== "active") return fail();
  const budget = await ctx.supabase.rpc("consume_service_request_rate_limit", { p_fingerprint_hash: hashRequestValue("intake-uploads-global"), p_window_seconds: 86400, p_max_requests: 100 });
  if (budget.error || !budget.data) return fail("RATE_LIMITED");
  const id = randomUUID();
  const { data: path, error } = await ctx.supabase.rpc("reserve_request_intake_asset", { p_token_hash: ctx.hash, p_asset_id: id, p_filename: file.name, p_mime: file.type, p_size: file.size, p_alt: alt.trim() });
  if (error || typeof path !== "string") return fail("ASSET_LIMIT");
  const upload = await ctx.supabase.storage.from(PROJECT_ASSETS_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) {
    await ctx.supabase.from("request_intake_assets").delete().eq("id", id).eq("request_id", ctx.draft.request_id);
    return fail();
  }
  const ready = await ctx.supabase.from("request_intake_assets").update({ status: "ready" }).eq("id", id).eq("request_id", ctx.draft.request_id);
  return ready.error ? fail() : { success: true, data: { id, filename: file.name } };
}

export async function deleteRequestIntakeAsset(input: unknown): Promise<Result<null>> {
  const parsed = z.object({ token: Token, assetId: z.uuid() }).strict().safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR");
  const ctx = await context(parsed.data.token);
  if (!ctx || ctx.draft.status !== "active") return fail();
  const { data: path, error } = await ctx.supabase.rpc("claim_request_intake_asset_delete", { p_token_hash: ctx.hash, p_asset_id: parsed.data.assetId });
  if (error || typeof path !== "string" || !path.startsWith(`projects/${ctx.draft.future_project_id}/assets/`)) return fail();
  const removed = await ctx.supabase.storage.from(PROJECT_ASSETS_BUCKET).remove([path]);
  if (removed.error) return fail();
  const deleted = await ctx.supabase.from("request_intake_assets").delete().eq("id", parsed.data.assetId).eq("request_id", ctx.draft.request_id);
  return deleted.error ? fail() : { success: true, data: null };
}

export async function updateRequestIntakeIntent(input: unknown): Promise<Result<{ revision: number }>> {
  const { CommercialAddonSelectionSchema, requestedAddonIssue } = await import("@/lib/commercial/addons");
  const { resolveCommercialAccess } = await import("@/lib/commercial/entitlements");
  const parsed = z.object({ token: Token, expectedRevision: z.number().int().nonnegative(), requestedPackageId: z.uuid(), requestedAddons: CommercialAddonSelectionSchema }).strict().safeParse(input);
  if (!parsed.success) return fail("VALIDATION_ERROR");
  const ctx = await context(parsed.data.token);
  if (!ctx || ctx.draft.status !== "active") return fail();
  const { data: pkg, error } = await ctx.supabase.from("packages").select("capabilities").eq("id", parsed.data.requestedPackageId).single();
  if (error || !pkg) return fail("VALIDATION_ERROR");
  const packageAccess = resolveCommercialAccess({ packageCapabilities: pkg.capabilities ?? [] });
  const issue = requestedAddonIssue(parsed.data.requestedAddons, packageAccess.entitlements);
  if (packageAccess.issues.length || issue) return { success: false, error: issue ?? "El plan no está disponible.", code: "VALIDATION_ERROR" };
  const saved = await ctx.supabase.rpc("save_request_intent", { p_token_hash: ctx.hash, p_revision: parsed.data.expectedRevision, p_package_id: parsed.data.requestedPackageId, p_addons: parsed.data.requestedAddons });
  return saved.error ? fail(saved.error.message.includes("Revision conflict") ? "REVISION_CONFLICT" : "UNAVAILABLE") : { success: true, data: { revision: saved.data as number } };
}
