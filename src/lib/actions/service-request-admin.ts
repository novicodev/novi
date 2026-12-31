"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { hashRequestValue } from "@/lib/service-requests";
import { createServiceRoleClient } from "@/lib/supabase/server";

const STATUSES = ["new", "contacted", "qualified", "converted", "in-production", "delivered", "rejected"] as const;
type Status = (typeof STATUSES)[number];
type Result<T> = { success: true; data: T } | { success: false; code: "UNAUTHORIZED" | "VALIDATION_ERROR" | "NOT_FOUND" | "DB_ERROR" | "CONFIGURATION_ERROR" };

const failure = (code: Exclude<Result<never>, { success: true }>["code"]): Result<never> => ({ success: false, code });

const noMarkup = (message: string) => !/[<>]/.test(message);
const validCalendarDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const ADMIN_STATUSES = ["new", "contacted", "qualified"] as const;

const AdminServiceRequestSchema = z
  .object({
    contactName: z.string().trim().min(2).max(100).refine(noMarkup, "Texto inválido"),
    contactChannel: z.enum(["whatsapp", "email"]),
    contactValue: z.string().trim().min(3).max(160).refine(noMarkup, "Texto inválido"),
    eventType: z.enum(["boda", "xv", "cumpleanos", "otro", "first-communion"]),
    eventDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
      .refine(validCalendarDate, "Fecha inválida")
      .optional(),
    message: z.string().trim().max(500).refine(noMarkup, "Texto inválido").optional(),
    status: z.enum(ADMIN_STATUSES).optional(),
  })
  .superRefine((value, context) => {
    const isEmail = value.contactChannel === "email";
    const valid = isEmail
      ? z.email().safeParse(value.contactValue).success
      : /^[+\d][\d\s().-]{6,}$/.test(value.contactValue);
    if (!valid) {
      context.addIssue({
        code: "custom",
        path: ["contactValue"],
        message: isEmail ? "Email inválido" : "WhatsApp inválido",
      });
    }
  });

type AdminServiceRequestInput = z.infer<typeof AdminServiceRequestSchema>;

export async function listServiceRequests(): Promise<Result<unknown[]>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return failure("UNAUTHORIZED");
  const { data, error } = await supabase.from("service_requests").select("id, public_ref, status, contact_name, contact_channel, event_type, event_date, event_id, project_id, created_at, updated_at").order("created_at", { ascending: false });
  return error ? failure("DB_ERROR") : { success: true, data: data ?? [] };
}

export async function getServiceRequest(id: string): Promise<Result<unknown>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return failure("UNAUTHORIZED");
  const { data, error } = await supabase.from("service_requests").select("id, public_ref, status, contact_name, contact_channel, contact_value, event_type, event_date, message, internal_notes, event_id, project_id, catalog_design_id, requested_package_id, requested_addons, commercial_snapshot, source, attribution, intake_state, created_at, updated_at").eq("id", id).maybeSingle();
  if (error) return failure("DB_ERROR");
  return data ? { success: true, data } : failure("NOT_FOUND");
}

async function updateRequest(id: string, values: Record<string, unknown>): Promise<Result<null>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return failure("UNAUTHORIZED");
  const { data, error } = await supabase.from("service_requests").update(values).eq("id", id).select("id").maybeSingle();
  if (error) return failure("DB_ERROR");
  return data ? { success: true, data: null } : failure("NOT_FOUND");
}

function isServiceRequestStatus(value: unknown): value is Status {
  return typeof value === "string" && STATUSES.includes(value as Status);
}

export async function updateServiceRequestStatus(id: string, status: unknown): Promise<Result<null>> {
  if (!isServiceRequestStatus(status)) return failure("VALIDATION_ERROR");
  return updateRequest(id, { status });
}

/**
 * Confirming an order accepts the request, so the administrator does not have to
 * qualify it by hand first. Only an open request that nobody changed since it was
 * read is accepted; the returned revision is the one the confirmation must send.
 */
export async function qualifyServiceRequest(id: string, expectedUpdatedAt: unknown): Promise<Result<{ updatedAt: string }>> {
  if (!z.uuid().safeParse(id).success || !z.iso.datetime({ offset: true }).safeParse(expectedUpdatedAt).success) return failure("VALIDATION_ERROR");
  const supabase = await getAuthorizedClient();
  if (!supabase) return failure("UNAUTHORIZED");
  const { data, error } = await supabase.from("service_requests").update({ status: "qualified" })
    .eq("id", id).eq("updated_at", expectedUpdatedAt).in("status", ["new", "contacted"]).select("updated_at").maybeSingle();
  if (error) return failure("DB_ERROR");
  return data ? { success: true, data: { updatedAt: data.updated_at as string } } : failure("NOT_FOUND");
}

export async function addInternalNote(id: string, note: unknown): Promise<Result<null>> {
  if (typeof note !== "string" || !note.trim() || note.length > 2000) return failure("VALIDATION_ERROR");
  return updateRequest(id, { internal_notes: note.trim() });
}

export async function associateServiceRequestEvent(id: string, eventId: unknown): Promise<Result<null>> {
  if (typeof eventId !== "string" || !eventId.trim()) return failure("VALIDATION_ERROR");
  return updateRequest(id, { event_id: eventId });
}

export async function createServiceRequestAsAdmin(
  input: unknown,
): Promise<Result<{ id: string; public_ref: string }>> {
  const authorized = await getAuthorizedClient();
  if (!authorized) return failure("UNAUTHORIZED");

  const parsed = AdminServiceRequestSchema.safeParse(input);
  if (!parsed.success) return failure("VALIDATION_ERROR");

  const data: AdminServiceRequestInput = parsed.data;
  const normalizedMessage = data.message?.trim() ? data.message.trim() : undefined;
  const normalizedEventDate = data.eventDate?.trim() ? data.eventDate : undefined;
  const status = data.status ?? "new";

  let idempotencyHash: string;
  let publicRef: string;
  try {
    const rawKey = randomUUID();
    idempotencyHash = hashRequestValue(rawKey);
    publicRef = `sol-${idempotencyHash.slice(0, 12)}`;
  } catch {
    return failure("CONFIGURATION_ERROR");
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return failure("CONFIGURATION_ERROR");
  }

  const payload: Record<string, unknown> = {
    public_ref: publicRef,
    idempotency_hash: idempotencyHash,
    contact_name: data.contactName.trim(),
    contact_channel: data.contactChannel,
    contact_value: data.contactValue.trim(),
    event_type: data.eventType,
    event_date: normalizedEventDate ?? null,
    message: normalizedMessage ?? null,
    consent_at: new Date().toISOString(),
    source: "admin",
  };

  // Insert via service_role so RLS bypass works even before status column was added to the service_role grant.
  // Status defaults to 'new' via DB; if admin requested contacted|qualified we update via the authorized (authenticated) client which already has update privilege.
  const { data: inserted, error } = await supabase
    .from("service_requests")
    .insert(payload)
    .select("id, public_ref")
    .single();

  if (error || !inserted) return failure("DB_ERROR");

  const insertedId = (inserted as { id: string }).id;
  const insertedRef = (inserted as { public_ref: string }).public_ref;

  if (status !== "new") {
    const { error: statusError } = await authorized.from("service_requests").update({ status }).eq("id", insertedId);
    if (statusError) return failure("DB_ERROR");
  }

  return { success: true, data: { id: insertedId, public_ref: insertedRef } };
}
