import { ORDER_STATUS_FILTER_SLUGS } from "@/lib/orders/orderList";
import type { ChatwootClient } from "./client";
import { matchOrderForPhone, matchOrderForReference, type OrderMatchRows } from "./orderMatch";
import { toE164 } from "./phone";
import { findReference } from "./webhook";

export const REQUEST_LABEL = "solicitud";
/** Labels Novi owns; any other label on a conversation was set by a person and is kept. */
const NOVI_LABELS = new Set<string>([...Object.values(ORDER_STATUS_FILTER_SLUGS), REQUEST_LABEL]);

export type LinkRows = Omit<OrderMatchRows, "customers"> & { customers: { id: string; phone: string | null; chatwoot_contact_id: number | null }[] };

/** `phone` in E.164, or null when WhatsApp shows none; `references` are request references. */
export type LinkLookup = { phone: string | null; references: string[] };

export interface LinkConversationDeps {
  client: Pick<ChatwootClient, "updateContactAttributes" | "getConversationLabels" | "setConversationLabels" | "sendPrivateNote">;
  loadRows(lookup: LinkLookup): Promise<LinkRows>;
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
 *
 * The reference in the message wins, because it names one order; then the
 * phone; then the reference an earlier link left on the contact, for customers
 * whose number WhatsApp does not show.
 */
export async function linkConversationToOrder(
  event: { contactId: number; conversationId: number; senderPhone: string | null; content: string; knownReference: string | null },
  deps: LinkConversationDeps,
): Promise<{ linked: "project" | "request" | null }> {
  const phone = toE164(event.senderPhone);
  const reference = findReference(event.content);
  const references = [...new Set([reference, event.knownReference].filter((r): r is string => Boolean(r)))];
  if (!phone && !references.length) return { linked: null };
  const rows = await deps.loadRows({ phone, references });
  const match = (reference ? matchOrderForReference(reference, rows) : null)
    ?? (phone ? matchOrderForPhone(phone, rows) : null)
    ?? (event.knownReference ? matchOrderForReference(event.knownReference, rows) : null);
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
    const samePhone = phone !== null && toE164(customer?.phone) === phone;
    // Someone else may write with the reference: the order keeps its first contact.
    if (samePhone || !customer?.chatwoot_contact_id) await deps.saveContactId(match.customerId, event.contactId);
    else if (match.reference === event.knownReference) return { linked: "project" };
    const others = match.otherProjectIds.map((id) => `- ${origin}/admin/projects/${id}`);
    await deps.client.sendPrivateNote(event.conversationId, [
      `Pedido en Novi: ${orderUrl}`,
      ...(samePhone ? [] : ["Lo encontré por la referencia de la solicitud, no por el teléfono. Confirma que sea el cliente."]),
      ...(others.length ? ["Otros pedidos de este cliente:", ...others] : []),
    ].join("\n"));
  }
  return { linked: "project" };
}
