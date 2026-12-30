import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Opens the private form when a Wompi payment covers what was agreed. A failure
 * never affects the payment: the client's page tries again, and the
 * administrator can always enable the form by hand.
 */
export async function openFormAfterPayment(db: SupabaseClient, projectId: string): Promise<boolean> {
  try {
    const { data, error } = await db.rpc("open_onboarding_after_gateway_payment", { p_project_id: projectId });
    if (error) { console.warn("wompi form not opened", { reason: "error" }); return false; }
    return (data as { opened?: unknown } | null)?.opened === true;
  } catch {
    return false;
  }
}
