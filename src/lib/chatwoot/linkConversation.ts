import { ORDER_STATUS_FILTER_SLUGS } from "@/lib/orders/orderList";
import type { ChatwootClient } from "./client";
import { matchOrderForPhone, type OrderMatchRows } from "./orderMatch";
import { toE164 } from "./phone";

export const REQUEST_LABEL = "solicitud";
/** Labels Novi owns; any other label on a conversation was set by a person and is kept. */
const NOVI_LABELS = new Set<string>([...Object.values(ORDER_STATUS_FILTER_SLUGS), REQUEST_LABEL]);

export type LinkRows = Omit<OrderMatchRows, "customers"> & { customers: { id: string; phone: string | null; chatwoot_contact_id: number | null }[] };

export interface LinkConversationDeps {
  client: Pick<ChatwootClient, "updateContactAttributes" | "getConversationLabels" | "setConversationLabels" | "sendPrivateNote">;
  loadRows(phone: string): Promise<LinkRows>;
  saveContactId(customerId: string, contactId: number): Promise<void>;
  /** Public origin of Novi, used for admin links shown to Emilio inside Chatwoot. */
  appUrl: string;
}

async function applyLabel(client: LinkConversationDeps["client"], conversationId: number, label: string | null) {
  const current = await client.getConversationLabels(conversationId);
  const next = [...current.filter((l) => !NOVI_LABELS.has(l)), ...(label ? [label] : [])];
  const same = next.length === current.length && next.every((l) => current.includes(l));
  if (!same) await client.setConversationLabels(conversationId, next);
}

/**
 * Links a customer's Chatwoot contact and conversation to their Novi order:
 * contact attributes with the admin link and status, one status label, and a
 * one-time private note when the contact is first linked.
 */
export async function linkConversationToOrder(
  event: { contactId: number; conversationId: number; senderPhone: string | null },
  deps: LinkConversationDeps,
): Promise<{ linked: "project" | "request" | null }> {
  const phone = toE164(event.senderPhone);
  if (!phone) return { linked: null };
  const rows = await deps.loadRows(phone);
  const match = matchOrderForPhone(phone, rows);
  if (!match) return { linked: null };
  const origin = deps.appUrl.replace(/\/+$/, "");

  if (match.kind === "request") {
    await deps.client.updateContactAttributes(event.contactId, {
      novi_pedido_url: `${origin}/admin/requests/${match.requestId}`,
      novi_estado: "Solicitud",
      novi_referencia: match.reference ?? "",
    });
    await applyLabel(deps.client, event.conversationId, REQUEST_LABEL);
    return { linked: "request" };
  }

  const orderUrl = `${origin}/admin/projects/${match.projectId}`;
  await deps.client.updateContactAttributes(event.contactId, {
    novi_pedido_url: orderUrl,
    novi_estado: match.label ?? "Sin estado",
    novi_referencia: match.reference ?? "",
  });
  await applyLabel(deps.client, event.conversationId, match.status ? ORDER_STATUS_FILTER_SLUGS[match.status] : null);

  const customer = rows.customers.find((c) => c.id === match.customerId);
  if (customer?.chatwoot_contact_id !== event.contactId) {
    await deps.saveContactId(match.customerId, event.contactId);
    const others = match.otherProjectIds.map((id) => `- ${origin}/admin/projects/${id}`);
    await deps.client.sendPrivateNote(event.conversationId, [
      `Pedido en Novi: ${orderUrl}`,
      ...(others.length ? ["Otros pedidos con este teléfono:", ...others] : []),
    ].join("\n"));
  }
  return { linked: "project" };
}
