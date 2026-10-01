"use server";

import { requestedAddonIssue } from "@/lib/commercial/addons";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { hashRequestValue } from "@/lib/service-requests";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import {
  normalizeServiceRequest,
  ServiceRequestSchema,
} from "@/lib/validation/service-request";

export type ServiceRequestResult =
  | { success: true; data: { reference: string; whatsappUrl?: string } }
  | { success: false; code: string; error: string; requestId: string };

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

function whatsappUrl(reference: string): string | undefined {
  const number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "");
  if (!number) return undefined;
  return `https://wa.me/${number}?text=${encodeURIComponent(`Hola, mi solicitud ${reference}`)}`;
}

function requestMessage(familySlug?: string, variantSlug?: string, message?: string): string | null {
  const family = familySlug ? getPortfolioFamily(familySlug) : undefined;
  const variant = family?.variants.find(({ slug }) => slug === variantSlug);
  return [family && variant ? `Diseño elegido: ${family.name} · ${variant.name}` : undefined, message]
    .filter((part): part is string => Boolean(part))
    .join("\n\n") || null;
}

export async function submitServiceRequest(input: unknown): Promise<ServiceRequestResult> {
  const startedAt = Date.now();
  const requestId = randomUUID();
  const parsed = ServiceRequestSchema.safeParse(input);
  if (!parsed.success) {
    const result = safeFailure("VALIDATION_ERROR", requestId);
    observe(requestId, "VALIDATION_ERROR", "rejected", startedAt);
    return result;
  }

  const request = normalizeServiceRequest(parsed.data);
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

  if (request.requestedPackageId) {
    const { data: pkg, error } = await createServiceRoleClient().from("packages").select("id, capabilities").eq("id", request.requestedPackageId).maybeSingle();
    if (error || !pkg) return safeFailure("VALIDATION_ERROR", requestId);
    const packageAccess = resolveCommercialAccess({ packageCapabilities: pkg.capabilities ?? [] });
    const selectionIssue = requestedAddonIssue(request.requestedAddons ?? [], packageAccess.entitlements);
    if (packageAccess.issues.length || selectionIssue) return { ...safeFailure("VALIDATION_ERROR", requestId), error: selectionIssue ?? "El plan solicitado no está disponible." };
  }

  const reference = `sol-${idempotencyHash.slice(0, 12)}`;
  const whatsapp = () => whatsappUrl(reference);
  let supabase;
  try {
    supabase = createServiceRoleClient();
    const { data: existing, error: lookupError } = await supabase
      .from("service_requests")
      .select("public_ref")
      .eq("idempotency_hash", idempotencyHash)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) {
      const result = { success: true as const, data: { reference: existing.public_ref, whatsappUrl: whatsapp() } };
      observe(requestId, "IDEMPOTENT_RETRY", "accepted", startedAt);
      return result;
    }
  } catch {
    const result = safeFailure("PERSISTENCE_ERROR", requestId);
    observe(requestId, "PERSISTENCE_ERROR", "rejected", startedAt);
    return result;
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

  const { error } = await supabase.from("service_requests").insert({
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
    ...(request.requestedPackageId ? { requested_package_id: request.requestedPackageId } : {}),
    ...(request.requestedAddons ? { requested_addons: request.requestedAddons } : {}),
  });

  if (error) {
    if (error.code === "23505") {
      observe(requestId, "IDEMPOTENT_RETRY", "accepted", startedAt);
      return {
        success: true,
        data: { reference, whatsappUrl: whatsapp() },
      };
    }
    const result = safeFailure("PERSISTENCE_ERROR", requestId);
    observe(requestId, "PERSISTENCE_ERROR", "rejected", startedAt);
    return result;
  }

  observe(requestId, "ACCEPTED", "accepted", startedAt);
  return { success: true, data: { reference, whatsappUrl: whatsapp() } };
}
