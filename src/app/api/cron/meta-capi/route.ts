import { timingSafeEqual } from "node:crypto";
import { capiConfig, deliverCapi } from "@/lib/analytics/capi";
import { createServiceRoleClient } from "@/lib/supabase/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || secret.length < 32 || Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return new Response(null, { status: 401 });
  const config = capiConfig();
  if (!config) return Response.json({ enabled: false }, { headers: { "Cache-Control": "no-store" } });
  try { return Response.json(await deliverCapi(createServiceRoleClient(), config), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "delivery_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
