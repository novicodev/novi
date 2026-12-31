import { chatwootConfig } from "@/lib/chatwoot/config";
import { parseChatwootEvent, verifyChatwootSignature } from "@/lib/chatwoot/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 256 * 1024;
const noStore = { "Cache-Control": "no-store" };

/**
 * Receives Chatwoot webhooks (message_created, conversation_status_changed).
 * Only verified events from the configured WhatsApp inbox are accepted.
 * Linking to orders and automations arrive in later issues (#387, #388).
 */
export async function POST(request: Request) {
  const config = chatwootConfig();
  if (!config) return new Response(null, { status: 404 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_BODY_BYTES) return new Response(null, { status: 413 });

  const verified = verifyChatwootSignature({
    secret: config.webhookSecret,
    rawBody,
    timestamp: request.headers.get("x-chatwoot-timestamp"),
    signature: request.headers.get("x-chatwoot-signature"),
  });
  if (!verified) return new Response(null, { status: 401 });

  let payload: unknown = null;
  try { payload = JSON.parse(rawBody); } catch { /* malformed bodies are ignored */ }
  const event = parseChatwootEvent(payload);
  if (event.kind === "ignored" || (event.inboxId !== null && event.inboxId !== config.inboxId)) {
    return Response.json({ received: "ignored" }, { headers: noStore });
  }

  // Ids only: message content and phone numbers are personal data.
  console.info("chatwoot.webhook", { kind: event.kind, conversationId: event.conversationId });
  return Response.json({ received: event.kind }, { headers: noStore });
}
