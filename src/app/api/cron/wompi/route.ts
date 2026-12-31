import { timingSafeEqual } from "node:crypto";
import { wompiConfig } from "@/lib/payments/wompi/config";
import { syncWompiTransaction } from "@/lib/payments/wompi/sync";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const BATCH = 50;
const headers = { "Cache-Control": "no-store" };

/** Once a day: payments that were still pending and whose final notice never arrived. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || secret.length < 32 || Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return new Response(null, { status: 401 });
  const config = wompiConfig();
  if (!config) return Response.json({ enabled: false }, { headers });
  try {
    const db = createServiceRoleClient();
    const { data, error } = await db.from("project_payment_attempts").select("external_id")
      .eq("status", "pending").eq("environment", config.environment).not("external_id", "is", null)
      .order("updated_at").limit(BATCH);
    if (error) throw new Error("attempts_unavailable");
    let resolved = 0, failed = 0;
    for (const { external_id: id } of data ?? []) {
      const result = await syncWompiTransaction(db, config, id as string);
      if (!result.ok) failed += 1;
      else if (result.outcome !== "unchanged") resolved += 1;
    }
    return Response.json({ checked: data?.length ?? 0, resolved, failed }, { headers });
  } catch {
    return Response.json({ error: "check_unavailable" }, { status: 503, headers });
  }
}
