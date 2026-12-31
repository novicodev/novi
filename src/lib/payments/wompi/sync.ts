import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { scheduleCapiPurchase } from "@/lib/analytics/capi-immediate";
import { fetchWompiTransaction, paymentMethodOf } from "./client";
import type { WompiConfig } from "./config";
import { openFormAfterPayment } from "./openForm";

const ResultSchema = z.object({
  outcome: z.enum(["unknown", "unchanged", "updated", "recorded", "voided", "review"]),
  project_id: z.uuid().optional(),
});

export type SyncResult =
  | { ok: true; outcome: z.infer<typeof ResultSchema>["outcome"]; projectId: string | null }
  /** `retry`: Wompi or the database did not answer; ask again later. */
  | { ok: false; reason: "not_found" | "other_project" | "retry" };

/**
 * The one path from a Wompi transaction to Novi's records. The notice, the
 * client's return, the daily check and the administrator all end here, and
 * repeating it is harmless.
 */
export async function syncWompiTransaction(
  db: SupabaseClient, config: WompiConfig, transactionId: string,
  options: { projectId?: string; request?: typeof fetch } = {},
): Promise<SyncResult> {
  const lookup = await fetchWompiTransaction(config, transactionId, options.request);
  if (!lookup.found) return { ok: false, reason: lookup.reason === "not_found" ? "not_found" : "retry" };
  const { transaction } = lookup;
  if (options.projectId) {
    const { data, error } = await db.from("project_payment_attempts").select("project_id").eq("reference", transaction.reference).maybeSingle();
    if (error) return { ok: false, reason: "retry" };
    if (data?.project_id !== options.projectId) return { ok: false, reason: "other_project" };
  }
  const { data, error } = await db.rpc("record_gateway_transaction", {
    p_provider: "wompi", p_environment: config.environment, p_reference: transaction.reference, p_external_id: transaction.id,
    p_status: transaction.status, p_amount_in_cents: transaction.amount_in_cents, p_currency: transaction.currency,
    p_method: paymentMethodOf(transaction.payment_method_type), p_occurred_at: transaction.finalized_at ?? new Date().toISOString(),
  });
  const result = ResultSchema.safeParse(data);
  if (error || !result.success) return { ok: false, reason: "retry" };
  const projectId = result.data.project_id ?? null;
  // Status and outcome only: no reference, link, amount or client data.
  console.info("wompi transaction", { status: transaction.status, outcome: result.data.outcome });
  if (result.data.outcome === "recorded" && projectId) {
    scheduleCapiPurchase(projectId);
    await openFormAfterPayment(db, projectId);
  }
  return { ok: true, outcome: result.data.outcome, projectId };
}
