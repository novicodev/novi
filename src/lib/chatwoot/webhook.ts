import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const MAX_SKEW_SECONDS = 300;

/** Chatwoot signs `sha256=HMAC-SHA256(secret, "{timestamp}.{raw_body}")`. */
export function verifyChatwootSignature(input: {
  secret: string;
  rawBody: string;
  timestamp: string | null;
  signature: string | null;
  nowSeconds?: number;
}): boolean {
  const { secret, rawBody, timestamp, signature } = input;
  if (!timestamp || !signature || !/^\d{1,12}$/.test(timestamp)) return false;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > MAX_SKEW_SECONDS) return false;
  const match = /^sha256=([0-9a-f]{64})$/i.exec(signature);
  if (!match) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  const supplied = Buffer.from(match[1], "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export type ChatwootEvent =
  | {
      kind: "message_created";
      messageId: number;
      conversationId: number;
      inboxId: number | null;
      /** Set only when a contact (customer) wrote the message. */
      contactId: number | null;
      direction: "incoming" | "outgoing" | "activity" | "template";
      isPrivate: boolean;
      content: string;
      senderPhone: string | null;
    }
  | { kind: "conversation_status_changed"; conversationId: number; inboxId: number | null; status: string }
  | { kind: "ignored" };

const directions = ["incoming", "outgoing", "activity", "template"] as const;
const id = z.number().int().positive();

const messageCreated = z.object({
  event: z.literal("message_created"),
  id,
  content: z.string().nullish(),
  message_type: z.union([z.enum(directions), z.number().int().min(0).max(3)]),
  private: z.boolean().nullish(),
  inbox: z.object({ id }).nullish(),
  conversation: z.object({ id, inbox_id: id.nullish() }),
  sender: z.object({ id: id.nullish(), type: z.string().nullish(), phone_number: z.string().nullish() }).nullish(),
});

const statusChanged = z.object({
  event: z.literal("conversation_status_changed"),
  id,
  status: z.string(),
  inbox_id: id.nullish(),
});

export function parseChatwootEvent(payload: unknown): ChatwootEvent {
  const message = messageCreated.safeParse(payload);
  if (message.success) {
    const m = message.data;
    const direction = typeof m.message_type === "number" ? directions[m.message_type] : m.message_type;
    // Chatwoot labels agents ("user") and bots ("agent_bot") but sends contacts without a type.
    const isContact = direction === "incoming" && (m.sender?.type ?? "contact").toLowerCase() === "contact";
    return {
      kind: "message_created",
      messageId: m.id,
      conversationId: m.conversation.id,
      inboxId: m.inbox?.id ?? m.conversation.inbox_id ?? null,
      contactId: isContact ? m.sender?.id ?? null : null,
      direction,
      isPrivate: m.private ?? false,
      content: m.content ?? "",
      senderPhone: isContact ? m.sender?.phone_number ?? null : null,
    };
  }
  const status = statusChanged.safeParse(payload);
  if (status.success) {
    return { kind: "conversation_status_changed", conversationId: status.data.id, inboxId: status.data.inbox_id ?? null, status: status.data.status };
  }
  return { kind: "ignored" };
}
