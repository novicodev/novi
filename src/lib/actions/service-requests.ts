"use server";

import { serverConsent } from "@/lib/analytics/server-consent";
import { CONSENT_COOKIE } from "@/lib/analytics/consent-contract";
import { scheduleCapiEvent } from "@/lib/analytics/capi-immediate";
import { cookies, headers } from "next/headers";
import { withoutAdvertisingIds } from "@/lib/analytics/consent";
import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { hashRequestValue } from "@/lib/service-requests";
import { buildRequestWhatsAppUrl } from "@/lib/commercial/requestHandoff";
import { designEligibilityError } from "@/lib/commercial/eligibility";
import { getPortfolioFamily, selectionLabel } from "@/lib/portfolio/catalog";
import { buildRequestQuote, matchesReviewedQuote, RequestQuoteSchema, type RequestQuote } from "@/lib/commercial/quote";
import {
  normalizeServiceRequest,
  ServiceRequestReplaySchema,
} from "@/lib/validation/service-request";

export type ServiceRequestResult =
  | { success: true; data: { reference: string; quote: RequestQuote | null; leadEventId?: string; whatsappUrl?: string } }
  | { success: false; code: string; error: string; requestId: string; quote?: RequestQuote };

const DEFAULT_RATE_LIMIT_MAX = 3;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 600;

function safeFailure(code: string, requestId: string): Extract<ServiceRequestResult, { success: false }> {
  return { success: false, code, error: "No pudimos procesar la solicitud.", requestId };
}

function observe(requestId: string, code: string, status: "accepted" | "rejected", startedAt: number) {
  const entry = { requestId, code, latencyMs: Date.now() - startedAt, status };
  (status === "accepted" ? console.info : console.warn)(
    `service_request ${status}`,
    entry,
  );
}

function rateLimitConfig(): { maxRequests: number; windowSeconds: number } | null {
  const readPositiveInt = (name: string, fallback: number, max: number) => {
    const raw = process.env[name]?.trim();
    if (!raw) return fallback;
    if (!/^\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value > 0 && value <= max ? value : null;
  };
  const maxRequests = readPositiveInt("SERVICE_REQUEST_RATE_LIMIT_MAX", DEFAULT_RATE_LIMIT_MAX, 100);
  const windowSeconds = readPositiveInt("SERVICE_REQUEST_RATE_LIMIT_WINDOW_SECONDS", DEFAULT_RATE_LIMIT_WINDOW_SECONDS, 86_400);
  return maxRequests === null || windowSeconds === null ? null : { maxRequests, windowSeconds };
}

function requestMessage(familySlug?: string, variantSlug?: string, message?: string): string | null {
  const family = familySlug ? getPortfolioFamily(familySlug) : undefined;
  const variant = family?.variants.find(({ slug }) => slug === variantSlug);
  return [family && variant ? `Diseño elegido: ${selectionLabel(family, variant)}` : undefined, message]
    .filter((part): part is string => Boolean(part))
    .join("\n\n") || null;
}

export async function submitServiceRequest(input: unknown): Promise<ServiceRequestResult> {
  const startedAt = Date.now();
  const requestId = randomUUID();
  const parsed = ServiceRequestReplaySchema.safeParse(input);
  if (!parsed.success) {
    const result = safeFailure("VALIDATION_ERROR", requestId);
    observe(requestId, "VALIDATION_ERROR", "rejected", startedAt);
    return result;
  }

  const request = normalizeServiceRequest(parsed.data);
  let consent: Awaited<ReturnType<typeof serverConsent>> = null;
  try { consent = await serverConsent((await cookies()).get(CONSENT_COOKIE)?.value); } catch { /* Fail closed without blocking the commercial request. */ }
  const advertisingConsent = consent?.state === "granted";
  let analyticsUserAgent: string | null = null;
  if (advertisingConsent) {
    try {
      const value = (await headers()).get("user-agent");
      if (value && value.length <= 512 && !/[\r\n\x00]/.test(value)) analyticsUserAgent = value;
    } catch { /* Optional browser metadata never blocks a request. */ }
  }
  request.attribution = withoutAdvertisingIds(request.attribution ?? null, advertisingConsent);
  if (request.honeypot) {
    const result = safeFailure("ABUSE_REJECTED", requestId);
    observe(requestId, "ABUSE_REJECTED", "rejected", startedAt);
    return result;
  }
  let idempotencyHash: string;
  try {
    idempotencyHash = hashRequestValue(request.idempotencyKey);
  } catch {
    const result = safeFailure("CONFIGURATION_ERROR", requestId);
    observe(requestId, "CONFIGURATION_ERROR", "rejected", startedAt);
    return result;
  }
  const limits = rateLimitConfig();
  if (!limits) {
    const result = safeFailure("CONFIGURATION_ERROR", requestId);
    observe(requestId, "CONFIGURATION_ERROR", "rejected", startedAt);
    return result;
  }

  const reference = `sol-${idempotencyHash.slice(0, 12)}`;
  const accepted = (row: { public_ref: string; analytics_lead_id?: string; commercial_snapshot?: unknown }) => {
    const quote = row.commercial_snapshot == null ? null : RequestQuoteSchema.parse(row.commercial_snapshot);
    scheduleCapiEvent(row.analytics_lead_id);
    return {
      success: true as const,
      data: {
        reference: row.public_ref,
        leadEventId: row.analytics_lead_id,
        quote,
        whatsappUrl: buildRequestWhatsAppUrl(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER, row.public_ref, quote),
      },
    };
  };
  let supabase;
  try {
    supabase = createServiceRoleClient();
    const { data: existing, error: lookupError } = await supabase
      .from("service_requests")
      .select("public_ref,commercial_snapshot,analytics_lead_id")
      .eq("idempotency_hash", idempotencyHash)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) {
      const result = accepted(existing);
      observe(requestId, "IDEMPOTENT_RETRY", "accepted", startedAt);
      return result;
    }
  } catch {
    const result = safeFailure("PERSISTENCE_ERROR", requestId);
    observe(requestId, "PERSISTENCE_ERROR", "rejected", startedAt);
    return result;
  }

  const eligibilityError = request.familySlug && request.variantSlug
    ? designEligibilityError(request.familySlug, request.variantSlug, request.eventType) : null;
  if (eligibilityError) {
    observe(requestId, "DESIGN_INELIGIBLE", "rejected", startedAt);
    return { success: false, code: "DESIGN_INELIGIBLE", requestId, error: eligibilityError };
  }

  let quote: RequestQuote | null;
  try {
    quote = request.familySlug && request.variantSlug
      ? buildRequestQuote(request.familySlug, request.variantSlug, request.requestedAddons ?? []) : null;
    if (!quote && request.requestedAddons?.length) throw new Error("Missing commercial selection");
  } catch {
    observe(requestId, "UNDELIVERABLE_ADDONS", "rejected", startedAt);
    return { success: false, code: "UNDELIVERABLE_ADDONS", requestId, error: "Revisa el diseño, la variante y los servicios seleccionados." };
  }
  if (quote && !matchesReviewedQuote(request.reviewedQuote, quote)) {
    observe(requestId, "QUOTE_REVIEW_REQUIRED", "rejected", startedAt);
    return {
      success: false, code: "QUOTE_REVIEW_REQUIRED", requestId, quote,
      error: "La cotización cambió. Revisa el desglose y acepta el nuevo total antes de enviar.",
    };
  }

  const fingerprint = hashRequestValue(`${request.contactChannel}:${request.contactValue}`);
  let allowed: boolean | null = null;
  let rateLimitError: unknown = null;
  try {
    const result = await supabase.rpc("consume_service_request_rate_limit", {
      p_fingerprint_hash: fingerprint,
      p_window_seconds: limits.windowSeconds,
      p_max_requests: limits.maxRequests,
    });
    allowed = result.data;
    rateLimitError = result.error;
  } catch {
    rateLimitError = true;
  }
  if (rateLimitError) {
    const result = safeFailure("PERSISTENCE_ERROR", requestId);
    observe(requestId, "PERSISTENCE_ERROR", "rejected", startedAt);
    return result;
  }
  if (!allowed) {
    const result = safeFailure("RATE_LIMITED", requestId);
    observe(requestId, "RATE_LIMITED", "rejected", startedAt);
    return result;
  }

  let error;
  let saved;
  try {
    ({ data: saved, error } = await supabase.from("service_requests").insert({
      public_ref: reference,
      idempotency_hash: idempotencyHash,
      contact_name: request.contactName,
      contact_channel: request.contactChannel,
      contact_value: request.contactValue,
      event_type: request.eventType,
      event_date: request.eventDate ?? null,
      catalog_design_id: request.familySlug ?? null,
      message: requestMessage(request.familySlug, request.variantSlug, request.message),
      consent_at: new Date().toISOString(),
      source: "landing",
      requested_package_id: null,
      requested_addons: request.requestedAddons ?? [],
      commercial_snapshot: quote,
      attribution: request.attribution ?? null,
      analytics_user_agent: analyticsUserAgent,
      advertising_consent_id: consent?.id ?? null,
      advertising_consent_revision: consent?.revision ?? null,
    }).select("public_ref,commercial_snapshot,analytics_lead_id").single());
    if (!error && !saved) error = { code: "PERSISTENCE_ERROR" };
  } catch {
    error = { code: "PERSISTENCE_ERROR" };
  }

  if (error) {
    if (error.code === "23505") {
      // A unique violation alone proves nothing: recover only this exact key.
      try {
        const { data: existing, error: lookupError } = await supabase.from("service_requests")
          .select("public_ref,commercial_snapshot,analytics_lead_id").eq("idempotency_hash", idempotencyHash).maybeSingle();
        if (lookupError || !existing) throw lookupError ?? new Error("No matching retry");
        const result = accepted(existing);
        observe(requestId, "IDEMPOTENT_RETRY", "accepted", startedAt);
        return result;
      } catch {
        // Fall through to the same safe persistence error as other failures.
      }
    }
    const result = safeFailure("PERSISTENCE_ERROR", requestId);
    observe(requestId, "PERSISTENCE_ERROR", "rejected", startedAt);
    return result;
  }

  try {
    const result = accepted(saved!);
    observe(requestId, "ACCEPTED", "accepted", startedAt);
    return result;
  } catch {
    observe(requestId, "PERSISTENCE_ERROR", "rejected", startedAt);
    return safeFailure("PERSISTENCE_ERROR", requestId);
  }
}
