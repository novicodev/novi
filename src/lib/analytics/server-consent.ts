import "server-only";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { CONSENT_VERSION } from "./consent-contract";

export async function serverConsent(id: string | undefined) {
  if (!z.uuid().safeParse(id).success) return null;
  try {
    const { data, error } = await createServiceRoleClient().from("advertising_consents")
      .select("id,state,version,revision,expires_at").eq("id", id!).maybeSingle();
    if (error || !data || data.version !== CONSENT_VERSION || Date.parse(data.expires_at) <= Date.now()) return null;
    return data as { id: string; state: "granted" | "denied"; version: number; revision: number; expires_at: string };
  } catch { return null; }
}
