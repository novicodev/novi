"use server";
import { z } from "zod";
import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { PROJECT_ASSETS_BUCKET } from "@/lib/storage/project-assets";

export async function getRequestIntakeSummary(requestId: string) {
  const gate = await requireAdminGate();
  if (!gate.authorized || !z.uuid().safeParse(requestId).success) return null;
  const supabase = createServiceRoleClient();
  const [{ data: draft }, { data: assets }] = await Promise.all([
    supabase.from("request_intakes").select("status, form_answers, expires_at, revision").eq("request_id", requestId).maybeSingle(),
    supabase.from("request_intake_assets").select("filename, storage_path, approved_alt, status").eq("request_id", requestId).eq("status", "ready"),
  ]);
  if (!draft || draft.status === "promoted") return null;
  const signed = await Promise.all((assets ?? []).map(async (asset) => ({ filename: asset.filename, alt: asset.approved_alt,
    url: (await supabase.storage.from(PROJECT_ASSETS_BUCKET).createSignedUrl(asset.storage_path, 300)).data?.signedUrl,
  })));
  return { revision: draft.revision as number, status: draft.status, answers: draft.form_answers as Record<string, unknown>, assets: signed, expiresAt: draft.expires_at as string };
}

export async function revokeRequestIntake(requestId: string) {
  const gate = await requireAdminGate();
  if (!gate.authorized || !z.uuid().safeParse(requestId).success) return { success: false };
  const supabase = createServiceRoleClient();
  const { error } = await supabase.rpc("revoke_request_intake", { p_request_id: requestId, p_actor_user_id: gate.data.user_id });
  return { success: !error };
}
