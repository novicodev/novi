import { wompiConfig } from "@/lib/payments/wompi/config";
import { WompiTransactionIdSchema } from "@/lib/payments/wompi/client";
import { verifyEventSignature, WompiEventSchema } from "@/lib/payments/wompi/signature";
import { syncWompiTransaction } from "@/lib/payments/wompi/sync";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BYTES = 64 * 1024;
const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Wompi's notice. It only says which transaction to look at: the amount and the
 * status are then asked to Wompi. Anything but 200 makes Wompi try again, so
 * that is reserved for what a later attempt can solve.
 */
export async function POST(request: Request) {
  const config = wompiConfig();
  if (!config) return answer(404);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return answer(413);
  let event;
  try {
    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_BYTES) return answer(413);
    event = WompiEventSchema.safeParse(JSON.parse(text));
  } catch {
    return answer(400);
  }
  if (!event.success) return answer(400);
  if (!verifyEventSignature(event.data, config.eventsSecret)) {
    console.warn("wompi event rejected: signature");
    return answer(401);
  }
  if (event.data.event !== "transaction.updated") return answer(200);
  const id = WompiTransactionIdSchema.safeParse((event.data.data.transaction as { id?: unknown } | undefined)?.id);
  if (!id.success) return answer(400);
  try {
    const result = await syncWompiTransaction(createServiceRoleClient(), config, id.data);
    return answer(!result.ok && result.reason === "retry" ? 503 : 200);
  } catch {
    return answer(503);
  }
}
