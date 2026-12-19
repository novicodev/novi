import { z } from "zod";
import type { ChatwootConfig } from "./config";
import { whatsappSourceId } from "./phone";

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Carries only status and API path: Chatwoot error bodies can echo customer data. */
export class ChatwootError extends Error {
  constructor(readonly status: number | null, readonly path: string) {
    super(`Chatwoot request failed (${status ?? "invalid response"}) on ${path}`);
    this.name = "ChatwootError";
  }
}

export type ChatwootContact = { id: number; phoneNumber: string | null };
export type TemplateCategory = "UTILITY" | "MARKETING" | "SHIPPING_UPDATE" | "TICKET_UPDATE" | "ISSUE_RESOLUTION";
export type WhatsAppTemplate = {
  name: string;
  category: TemplateCategory;
  language: string;
  /** The template text already filled in; shown in Chatwoot's conversation. */
  content: string;
  /** Positional body parameters, e.g. { "1": "Ana" }. */
  body: Record<string, string>;
};

const contact = z.object({ id: z.number().int(), phone_number: z.string().nullish() }).passthrough();
const searchResponse = z.object({ payload: z.array(contact) });
const createContactResponse = z.object({ payload: z.union([z.object({ contact }).passthrough(), contact]) });
const conversation = z.object({
  id: z.number().int(),
  inbox_id: z.number().int(),
  status: z.string(),
  last_activity_at: z.number().nullish(),
}).passthrough();
const conversationsResponse = z.object({ payload: z.array(conversation) });
const idResponse = z.object({ id: z.number().int() }).passthrough();
const labelsResponse = z.object({ payload: z.array(z.string()) });
const anyPayload = z.object({ payload: z.unknown() }).passthrough();

const toContact = (value: z.infer<typeof contact>): ChatwootContact => ({ id: value.id, phoneNumber: value.phone_number ?? null });

export function createChatwootClient(config: ChatwootConfig, fetchImpl: FetchLike = fetch) {
  const root = `${config.baseUrl}/api/v1/accounts/${config.accountId}`;

  async function request<T>(schema: z.ZodType<T>, path: string, method = "GET", body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetchImpl(`${root}${path}`, {
        method,
        headers: { Authorization: `Bearer ${config.apiToken}`, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
      });
    } catch {
      throw new ChatwootError(null, path.split("?")[0]);
    }
    if (!response.ok) throw new ChatwootError(response.status, path.split("?")[0]);
    const parsed = schema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new ChatwootError(null, path.split("?")[0]);
    return parsed.data;
  }

  function sendMessage(conversationId: number, payload: Record<string, unknown>) {
    return request(idResponse, `/conversations/${conversationId}/messages`, "POST", { message_type: "outgoing", private: false, ...payload })
      .then(({ id }) => ({ id }));
  }

  const client = {
    async findContactByPhone(e164: string): Promise<ChatwootContact | null> {
      const { payload } = await request(searchResponse, `/contacts/search?q=${encodeURIComponent(e164)}`);
      const match = payload.find((item) => item.phone_number === e164);
      return match ? toContact(match) : null;
    },

    async createContact(input: { name: string; phoneNumber: string }): Promise<ChatwootContact> {
      const { payload } = await request(createContactResponse, "/contacts", "POST", { inbox_id: config.inboxId, name: input.name, phone_number: input.phoneNumber });
      const nested = z.object({ contact }).safeParse(payload);
      return toContact(nested.success ? nested.data.contact : contact.parse(payload));
    },

    async ensureContact(input: { name: string; phoneNumber: string }): Promise<ChatwootContact> {
      return (await client.findContactByPhone(input.phoneNumber)) ?? client.createContact(input);
    },

    async updateContactAttributes(contactId: number, attributes: Record<string, string | number | boolean | null>): Promise<void> {
      await request(anyPayload, `/contacts/${contactId}`, "PUT", { custom_attributes: attributes });
    },

    /** Newest unresolved conversation of the configured inbox, or a new one. */
    async ensureConversation(input: { contactId: number; phoneNumber: string }): Promise<{ id: number }> {
      const { payload } = await request(conversationsResponse, `/contacts/${input.contactId}/conversations`);
      const open = payload
        .filter((item) => item.inbox_id === config.inboxId && item.status !== "resolved")
        .sort((a, b) => (b.last_activity_at ?? 0) - (a.last_activity_at ?? 0))[0];
      if (open) return { id: open.id };
      const created = await request(idResponse, "/conversations", "POST", {
        inbox_id: config.inboxId, contact_id: input.contactId, source_id: whatsappSourceId(input.phoneNumber),
      });
      return { id: created.id };
    },

    async getConversationLabels(conversationId: number): Promise<string[]> {
      const { payload } = await request(labelsResponse, `/conversations/${conversationId}/labels`);
      return payload;
    },

    async setConversationLabels(conversationId: number, labels: string[]): Promise<void> {
      await request(anyPayload, `/conversations/${conversationId}/labels`, "POST", { labels });
    },

    sendText(conversationId: number, content: string) {
      return sendMessage(conversationId, { content });
    },

    sendPrivateNote(conversationId: number, content: string) {
      return sendMessage(conversationId, { content, private: true });
    },

    /** Templates must be approved in WhatsApp Manager; required outside the 24-hour window. */
    sendTemplate(conversationId: number, template: WhatsAppTemplate) {
      return sendMessage(conversationId, {
        content: template.content,
        template_params: { name: template.name, category: template.category, language: template.language, processed_params: { body: template.body } },
      });
    },
  };
  return client;
}

export type ChatwootClient = ReturnType<typeof createChatwootClient>;
