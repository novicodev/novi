import { hashRequestValue } from "@/lib/service-requests";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { serverConsent } from "@/lib/analytics/server-consent";
import { CONSENT_COOKIE, CONSENT_MAX_AGE, CONSENT_VERSION } from "@/lib/analytics/consent-contract";

function identity(request: NextRequest) {
  const id = request.cookies.get(CONSENT_COOKIE)?.value;
  return z.uuid().safeParse(id).success ? id! : randomUUID();
}
function reply(request: NextRequest, id: string, state: unknown, status = 200, expiresAt: string | null = null) {
  const response = NextResponse.json({ state, expiresAt }, { status, headers: { "Cache-Control": "no-store" } });
  response.cookies.set(CONSENT_COOKIE, id, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: "/", maxAge: CONSENT_MAX_AGE });
  // Legacy client-controlled consent never authorizes measurement.
  response.cookies.set("novi_ads_consent", "", { path: "/", maxAge: 0 });
  return response;
}
export async function GET(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ state: null }, { status: 403 });
  const id = identity(request);
  const consent = await serverConsent(id);
  return reply(request, id, consent?.state ?? null, 200, consent?.expires_at ?? null);
}
export async function POST(request: NextRequest) {
  // Browser capability is HttpOnly; identity cannot be chosen in the body.
  const origin = request.headers.get("origin");
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).host === (request.headers.get("host") ?? request.nextUrl.host) && ["http:", "https:"].includes(new URL(origin).protocol); } catch { /* Reject malformed Origin. */ }
  if (!sameOrigin || request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ state: null }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ state: null }, { status: 415 });
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ state: null }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 256) { await reader.cancel(); return NextResponse.json({ state: null }, { status: 413 }); }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  let input;
  try { input = z.object({ state: z.enum(["granted", "denied"]), version: z.literal(CONSENT_VERSION) }).strict().safeParse(JSON.parse(raw)); }
  catch { return NextResponse.json({ state: null }, { status: 400 }); }
  if (!input.success) return NextResponse.json({ state: null }, { status: 400 });
  const id = identity(request);
  try {
    const db = createServiceRoleClient();
    const limit = await db.rpc("consume_service_request_rate_limit", { p_fingerprint_hash: hashRequestValue(`privacy:${request.headers.get("x-real-ip") ?? "unknown"}`), p_window_seconds: 600, p_max_requests: 60 });
    if (limit.error) throw limit.error;
    if (!limit.data) return reply(request, id, null, 429);
    const { error } = await db.rpc("set_advertising_consent", { p_id: id, p_state: input.data.state, p_version: CONSENT_VERSION });
    if (error) throw error;
    const consent = await serverConsent(id);
    if (!consent || consent.state !== input.data.state) throw new Error("consent_not_confirmed");
    return reply(request, id, consent.state, 200, consent.expires_at);
  } catch { return reply(request, id, null, 503); }
}
