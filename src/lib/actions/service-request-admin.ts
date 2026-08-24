"use server";

import { getAuthorizedClient } from "@/lib/auth/authorization";

const STATUSES = ["new", "contacted", "qualified", "in-production", "delivered", "rejected"] as const;
type Status = (typeof STATUSES)[number];
type Result<T> = { success: true; data: T } | { success: false; code: "UNAUTHORIZED" | "VALIDATION_ERROR" | "NOT_FOUND" | "DB_ERROR" };

const failure = (code: Exclude<Result<never>, { success: true }>["code"]): Result<never> => ({ success: false, code });

export async function listServiceRequests(): Promise<Result<unknown[]>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return failure("UNAUTHORIZED");
  const { data, error } = await supabase.from("service_requests").select("id, public_ref, status, contact_name, contact_channel, event_type, event_date, event_id, created_at, updated_at").order("created_at", { ascending: false });
  return error ? failure("DB_ERROR") : { success: true, data: data ?? [] };
}

export async function getServiceRequest(id: string): Promise<Result<unknown>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return failure("UNAUTHORIZED");
  const { data, error } = await supabase.from("service_requests").select("id, public_ref, status, contact_name, contact_channel, contact_value, event_type, event_date, message, internal_notes, event_id, created_at, updated_at").eq("id", id).maybeSingle();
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

export async function addInternalNote(id: string, note: unknown): Promise<Result<null>> {
  if (typeof note !== "string" || !note.trim() || note.length > 2000) return failure("VALIDATION_ERROR");
  return updateRequest(id, { internal_notes: note.trim() });
}

export async function associateServiceRequestEvent(id: string, eventId: unknown): Promise<Result<null>> {
  if (typeof eventId !== "string" || !eventId.trim()) return failure("VALIDATION_ERROR");
  return updateRequest(id, { event_id: eventId });
}
