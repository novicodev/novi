"use server";

import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { hashRequestValue } from "@/lib/service-requests";
import { hashOnboardingToken } from "@/lib/onboarding/access";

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
  if (error || !draft) return null;
  return { supabase, draft, hash };
}

export async function beginRequestIntake(input: unknown): Promise<Result<{ path: string }>> {
  void input;
  return fail("AWAITING_ADMIN_CONFIRMATION");
}

export async function getRequestIntake(token: string) {
  const ctx = await context(token);
  if (!ctx) return fail();
  const { supabase, draft } = ctx;
  if (draft.status === "promoted") {
    const { data: access } = await supabase.from("project_onboarding_access").select("project_id").eq("token_hash", ctx.hash).maybeSingle();
    const readiness = access ? await supabase.rpc("onboarding_commercial_ready", { p_project_id: access.project_id }) : null;
    if (readiness?.data === true && !readiness.error) return { success: true as const, data: { promoted: true as const } };
  }
  const { data: request, error } = await supabase.from("service_requests").select("public_ref").eq("id", draft.request_id).single();
  if (error || !request) return fail();
  return { success: true as const, data: { promoted: false as const, reference: request.public_ref as string, status: draft.status as string } };

}

export async function saveRequestIntakeCheckpoint(input: unknown): Promise<Result<{ revision: number }>> {
  void input;
  return fail("AWAITING_ADMIN_CONFIRMATION");
}

export async function completeRequestIntake(input: unknown): Promise<Result<{ revision: number }>> {
  void input;
  return fail("AWAITING_ADMIN_CONFIRMATION");
}

export async function uploadRequestIntakeAsset(form: FormData): Promise<Result<{ id: string; filename: string }>> {
  void form;
  return fail("AWAITING_ADMIN_CONFIRMATION");
}

export async function deleteRequestIntakeAsset(input: unknown): Promise<Result<null>> {
  void input;
  return fail("AWAITING_ADMIN_CONFIRMATION");
}

export async function updateRequestIntakeIntent(input: unknown): Promise<Result<{ revision: number }>> {
  void input;
  return fail("AWAITING_ADMIN_CONFIRMATION");
}
