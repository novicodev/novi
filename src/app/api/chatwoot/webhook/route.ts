import { after } from "next/server";
import { chatwootConfig } from "@/lib/chatwoot/config";
import { createChatwootClient } from "@/lib/chatwoot/client";
import { linkConversationToOrder } from "@/lib/chatwoot/linkConversation";
import { loadLinkRows, saveCustomerContactId } from "@/lib/chatwoot/linkRows";
import { parseChatwootEvent, verifyChatwootSignature } from "@/lib/chatwoot/webhook";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 256 * 1024;
const noStore = { "Cache-Control": "no-store" };

/**
 * Receives Chatwoot webhooks (message_created, conversation_status_changed).
 * Only verified events from the configured WhatsApp inbox are accepted.
 * A customer's incoming message links the conversation to their order (#387).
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

  const appUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (event.kind === "message_created" && event.direction === "incoming" && !event.isPrivate && event.contactId && appUrl) {
    const { contactId, conversationId, senderPhone, content, knownReference } = event;
    // Chatwoot waits five seconds and does not retry, so it gets its answer first.
    after(async () => {
      try {
        const db = createServiceRoleClient();
        await linkConversationToOrder({ contactId, conversationId, senderPhone, content, knownReference }, {
          client: createChatwootClient(config),
          loadRows: (lookup) => loadLinkRows(db, lookup),
          saveContactId: (customerId, id) => saveCustomerContactId(db, customerId, id),
          appUrl,
        });
      } catch {
        // Best effort: the customer's next message links again.
        console.warn("chatwoot.link_failed", { conversationId });
      }
    });
  }
  return Response.json({ received: event.kind }, { headers: noStore });
}
