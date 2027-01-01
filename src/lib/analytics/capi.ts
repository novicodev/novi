import "server-only";
import { z } from "zod";
import { AttributionSchema, metaPurchase } from "./contracts";
import type { SupabaseClient } from "@supabase/supabase-js";

export type CapiConfig = { dataset: string; token: string; version: string; sourceUrl: string; testCode?: string; target: string };
export function capiConfig(): CapiConfig | null {
  if (process.env.META_CAPI_ENABLED !== "true") return null;
  const dataset = process.env.META_CAPI_DATASET_ID ?? "";
  const token = process.env.META_CAPI_ACCESS_TOKEN ?? "";
  const version = process.env.META_CAPI_GRAPH_VERSION ?? "";
  const sourceUrl = process.env.META_CAPI_LEAD_SOURCE_URL ?? "";
  const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const testCode = process.env.META_CAPI_TEST_EVENT_CODE || undefined;
  try {
    const url = new URL(sourceUrl);
    if (!/^\d{1,30}$/.test(dataset) || !token || !/^v\d+\.0$/.test(version) ||
      (pixel && pixel !== dataset) || url.protocol !== "https:" || url.search || url.hash || url.username || url.password ||
      (testCode && !/^[A-Za-z0-9_-]{1,100}$/.test(testCode))) return null;
    return { dataset, token, version, sourceUrl, testCode, target: `${dataset}:${testCode ? `test:${testCode}` : "live"}` };
  } catch { return null; }
}
export type CapiJob = { event_id: string; lease_id: string; attempts: number; name: string; occurred_at: string; payload: unknown; attribution: unknown; user_agent: string | null; request_created_at: string };
export function capiEvent(job: CapiJob, config: CapiConfig, now = Date.now()) {
  const eventId = z.uuid().parse(job.event_id);
  const eventTime = Math.floor(Date.parse(job.occurred_at) / 1000);
  if (!Number.isFinite(eventTime) || eventTime > Math.floor(now / 1000) || now / 1000 - eventTime >= 7 * 86400) throw new Error("expired");
  const attribution = AttributionSchema.safeParse(job.attribution);
  if (!attribution.success || !attribution.data.advertising_consent) throw new Error("ineligible");
  const a = attribution.data;
  const user_data: Record<string, string> = {};
  if (a._fbc) user_data.fbc = a._fbc;
  else if (a.fbclid) user_data.fbc = `fb.1.${Date.parse(job.request_created_at)}.${a.fbclid}`;
  if (a._fbp) user_data.fbp = a._fbp;
  if (!Object.keys(user_data).length) throw new Error("ineligible");
  if (job.name === "SubmitRequest" || job.name === "WhatsAppClick") {
    if (!job.user_agent || job.user_agent.length > 512 || /[\r\n\x00]/.test(job.user_agent)) throw new Error("ineligible");
    user_data.client_user_agent = job.user_agent;
    return { event_name: job.name === "WhatsAppClick" ? "Contact" : "Lead", event_id: eventId, event_time: eventTime, action_source: "website", event_source_url: config.sourceUrl, user_data };
  }
  if (job.name !== "OrderConverted") throw new Error("invalid");
  const purchase = metaPurchase(eventId, job.payload);
  // Orders are agreed with the customer in a conversation; Meta reserves system_generated for
  // automatic charges such as renewals, and website for a web checkout.
  return { event_name: purchase.name, event_id: eventId, event_time: eventTime, action_source: "chat", user_data,
    custom_data: { currency: purchase.currency, value: purchase.value } };
}

export async function deliverCapi(db: SupabaseClient, config: CapiConfig, send: typeof fetch = fetch, eventId?: string) {
  const { data, error } = eventId
    ? await db.rpc("claim_meta_capi_event", { p_target: config.target, p_event_id: z.uuid().parse(eventId) })
    : await db.rpc("claim_meta_capi", { p_target: config.target, p_limit: 20 });
  if (error) throw new Error("queue_unavailable");
  const counts = { sent: 0, retry: 0, failed: 0, skipped: 0 };
  for (const job of (data ?? []) as CapiJob[]) {
    let status: "sent" | "pending" | "failed" | "skipped" = "pending";
    let reason: string | null = null;
    let event: ReturnType<typeof capiEvent> | undefined;
    try { event = capiEvent(job, config); }
    catch (error) {
      reason = error instanceof Error && ["expired", "ineligible"].includes(error.message) ? error.message : "invalid";
      status = "skipped";
    }
    if (event) {
      const authorization = await db.rpc("begin_meta_capi_send", { p_event_id: job.event_id, p_target: config.target, p_lease_id: job.lease_id });
      if (authorization.error) throw new Error("queue_unavailable");
      if (authorization.data !== true) { counts.skipped++; continue; }
      try {
        const response = await send(`https://graph.facebook.com/${config.version}/${config.dataset}/events`, {
          method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.token}` },
          body: JSON.stringify({ data: [event], ...(config.testCode ? { test_event_code: config.testCode } : {}) }),
          signal: AbortSignal.timeout(5000), redirect: "error",
        });
        const body = await response.json().catch(() => null);
        if (response.ok && body?.events_received === 1 && !body?.error) status = "sent";
        else { reason = "provider"; status = response.status === 429 || response.status >= 500 || body?.error?.is_transient === true || (response.ok && !body?.error) ? "pending" : "failed"; }
      } catch { reason = "network"; }
    }
    // Lease token prevents a late worker from acknowledging another worker's attempt.
    const { data: acknowledged, error: updateError } = await db.rpc("finish_meta_capi_send", {
      p_event_id: job.event_id, p_target: config.target, p_lease_id: job.lease_id,
      p_status: status, p_reason: reason, p_delay: Math.min(3600, 60 * 2 ** Math.min(job.attempts, 6)),
    });
    // Revocation may have already cancelled a leased, not dispatched job.
    if (updateError) throw new Error("queue_unavailable");
    if (!["sent", "pending", "failed", "skipped"].includes(acknowledged)) { counts.skipped++; continue; }
    counts[acknowledged === "pending" ? "retry" : acknowledged as "sent" | "failed" | "skipped"]++;
  }
  return counts;
}
