"use server";

import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createRequestReference, hashRequestValue } from "@/lib/service-requests";
import {
  normalizeServiceRequest,
  ServiceRequestSchema,
} from "@/lib/validation/service-request";

export type ServiceRequestResult =
  | { success: true; data: { reference: string; whatsappUrl?: string } }
  | { success: false; code: string; error: string; requestId: string };

const cooldown = new Map<string, number>();
const COOLDOWN_MS = 10_000;

function safeFailure(code: string, requestId: string): ServiceRequestResult {
  return { success: false, code, error: "No pudimos procesar la solicitud.", requestId };
}

function whatsappUrl(reference: string): string | undefined {
  const number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "");
  if (!number) return undefined;
  return `https://wa.me/${number}?text=${encodeURIComponent(`Hola, mi solicitud ${reference}`)}`;
}

export async function submitServiceRequest(input: unknown): Promise<ServiceRequestResult> {
  const requestId = randomUUID();
  const parsed = ServiceRequestSchema.safeParse(input);
  if (!parsed.success) return safeFailure("VALIDATION_ERROR", requestId);

  const request = normalizeServiceRequest(parsed.data);
  const idempotencyHash = hashRequestValue(request.idempotencyKey);
  if (request.honeypot) return safeFailure("ABUSE_REJECTED", requestId);

  const fingerprint = hashRequestValue(`${request.contactChannel}:${request.contactValue}`);
  if (process.env.NODE_ENV !== "test") {
    const lastRequest = cooldown.get(fingerprint) ?? 0;
    if (Date.now() - lastRequest < COOLDOWN_MS) return safeFailure("RATE_LIMITED", requestId);
    cooldown.set(fingerprint, Date.now());
  }

  const supabase = await createClient();
  const { error } = await supabase.from("service_requests").insert({
    public_ref: createRequestReference(request.idempotencyKey),
    idempotency_hash: idempotencyHash,
    contact_name: request.contactName,
    contact_channel: request.contactChannel,
    contact_value: request.contactValue,
    event_type: request.eventType,
    event_date: request.eventDate ?? null,
    message: request.message ?? null,
    consent_at: new Date().toISOString(),
    source: "landing",
  });

  if (error) {
    if (error.code === "23505") {
      return {
        success: true,
        data: { reference: createRequestReference(request.idempotencyKey) },
      };
    }
    console.error("service_request persistence failure", { requestId, code: error.code });
    return safeFailure("PERSISTENCE_ERROR", requestId);
  }

  console.info("service_request accepted", { requestId, reference: createRequestReference(request.idempotencyKey) });
  const reference = createRequestReference(request.idempotencyKey);
  return { success: true, data: { reference, whatsappUrl: whatsappUrl(reference) } };
}
