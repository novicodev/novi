import { scheduleCapiEvent } from "@/lib/analytics/capi-immediate";
import { serverConsent } from "@/lib/analytics/server-consent";
import { CONSENT_COOKIE } from "@/lib/analytics/consent-contract";
import { hashRequestValue } from "@/lib/service-requests";
import { withoutAdvertisingIds } from "@/lib/analytics/consent";
import { PublicEventSchema } from "@/lib/analytics/contracts";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  // Browser only, same-origin and small allowlisted bodies. Never accept money events.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  // Next's internal URL can use localhost behind a proxy; compare the actual
  // HTTP Host, which browsers cannot replace, instead of that normalized URL.
  try {
    if (!origin || new URL(origin).host !== host || !["http:", "https:"].includes(new URL(origin).protocol) || request.headers.get("sec-fetch-site") === "cross-site") {
      return new Response(null, { status: 403 });
    }
  } catch { return new Response(null, { status: 403 }); }
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 4096) { await reader.cancel(); return new Response(null, { status: 413 }); }
    chunks.push(value);
  }
  let input;
  try { input = PublicEventSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
  catch { return new Response(null, { status: 400 }); }
  if (!input.success) return new Response(null, { status: 400 });
  try {
    const db = createServiceRoleClient();
    const event = input.data;
    const fingerprint = hashRequestValue(`analytics:${request.headers.get("x-real-ip") ?? "unknown"}`);
    const limit = await db.rpc("consume_service_request_rate_limit", { p_fingerprint_hash: fingerprint, p_window_seconds: 600, p_max_requests: 120 });
    if (limit.error) return new Response(null, { status: 503 });
    if (!limit.data) return new Response(null, { status: 429 });
    let requestId: string | null = null;
    let contactConsentRevision: number | null = null;
    const id = (request.headers.get("cookie") ?? "").split(/;\s*/).find((part) => part.startsWith(`${CONSENT_COOKIE}=`))?.slice(CONSENT_COOKIE.length + 1);
    const consent = await serverConsent(id);
    let attribution = withoutAdvertisingIds(event.attribution ?? null, consent?.state === "granted");
    let payload: object = event.payload;
    if (event.name === "WhatsAppClick") {
      const { data, error } = await db.from("service_requests").select("id,attribution,advertising_consent_id,advertising_consent_revision").eq("public_ref", event.payload.reference).maybeSingle();
      if (error || !data) return new Response(null, { status: 400 });
      requestId = data.id;
      const contactAllowed = consent?.state === "granted" && consent.id === data.advertising_consent_id &&
        consent.revision === data.advertising_consent_revision;
      contactConsentRevision = contactAllowed ? consent.revision : null;
      attribution = withoutAdvertisingIds(data.attribution, contactAllowed);
      payload = {}; // Reference is only a lookup; canonical relation is server-owned.
    }
    const { error } = await db.from("commercial_analytics_events").upsert({ id: event.occurrenceId, name: event.name,
      advertising_consent_revision: contactConsentRevision,
      dedupe_key: `interaction:${event.occurrenceId}`, request_id: requestId, payload, attribution },
    { onConflict: "dedupe_key", ignoreDuplicates: true });
    if (!error && event.name === "WhatsAppClick" && contactConsentRevision !== null) scheduleCapiEvent(event.occurrenceId);
    return new Response(null, { status: error ? 503 : 204 });
  } catch { return new Response(null, { status: 503 }); }
}
