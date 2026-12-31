import { describe, expect, it, vi } from "vitest";
import { linkConversationToOrder, type LinkConversationDeps } from "./linkConversation";
import type { OrderMatchRows } from "./orderMatch";

const phone = "+573001234567";
const baseRows = (): Omit<OrderMatchRows, "customers"> & { customers: { id: string; phone: string | null; chatwoot_contact_id: number | null }[] } => ({
  customers: [{ id: "c1", phone: "3001234567", chatwoot_contact_id: null }],
  projects: [{ id: "p1", customer_id: "c1", order_id: "o1", status: "in_progress", created_at: "2026-12-01T00:00:00Z" }],
  orders: [{ id: "o1", status: "deposit_paid" }],
  events: [],
  requests: [{ id: "r1", project_id: "p1", public_ref: "sol-abc", contact_channel: "whatsapp", contact_value: phone, created_at: "2026-11-30T00:00:00Z" }],
});

function deps(rows = baseRows(), labels: string[] = ["vip", "pendiente-de-pago"]) {
  const client = {
    updateContactAttributes: vi.fn(async () => {}),
    getConversationLabels: vi.fn(async () => labels),
    setConversationLabels: vi.fn(async () => {}),
    sendPrivateNote: vi.fn<(conversationId: number, content: string) => Promise<{ id: number }>>(async () => ({ id: 1 })),
  };
  const d: LinkConversationDeps = { client, loadRows: vi.fn(async () => rows), saveContactId: vi.fn(async () => {}), appUrl: "https://invitanovi.com" };
  return { d, client };
}
const reference = "sol-123456789abc";
const event = { contactId: 9, conversationId: 11, senderPhone: phone, content: "Hola", knownReference: null };

describe("linkConversationToOrder", () => {
  it("writes order attributes, swaps the status label keeping manual ones, and remembers the contact", async () => {
    const { d, client } = deps();
    expect(await linkConversationToOrder(event, d)).toEqual({ linked: "project" });
    expect(client.updateContactAttributes).toHaveBeenCalledWith(9, {
      novi_pedido_url: "https://invitanovi.com/admin/projects/p1",
      novi_estado: "En diseño",
      novi_referencia: "sol-abc",
    });
    expect(client.setConversationLabels).toHaveBeenCalledWith(11, ["vip", "en-diseno"]);
    expect(d.saveContactId).toHaveBeenCalledWith("c1", 9);
    expect(client.sendPrivateNote).toHaveBeenCalledTimes(1);
    expect(client.sendPrivateNote.mock.calls[0][1]).toContain("https://invitanovi.com/admin/projects/p1");
  });

  it("does not repeat the note or the save once the contact is linked, nor relabel when unchanged", async () => {
    const rows = baseRows(); rows.customers[0].chatwoot_contact_id = 9;
    const { d, client } = deps(rows, ["en-diseno"]);
    await linkConversationToOrder(event, d);
    expect(d.saveContactId).not.toHaveBeenCalled();
    expect(client.sendPrivateNote).not.toHaveBeenCalled();
    expect(client.setConversationLabels).not.toHaveBeenCalled();
  });

  it("lists the other orders of the same phone in the first note", async () => {
    const rows = baseRows();
    rows.projects.push({ id: "p0", customer_id: "c1", order_id: "o0", status: "approved", created_at: "2026-01-01T00:00:00Z" });
    rows.orders.push({ id: "o0", status: "deposit_paid" });
    const { d, client } = deps(rows);
    await linkConversationToOrder(event, d);
    expect(client.sendPrivateNote.mock.calls[0][1]).toContain("https://invitanovi.com/admin/projects/p0");
  });

  it("links an unconverted request", async () => {
    const rows = { ...baseRows(), customers: [], projects: [], orders: [],
      requests: [{ id: "r2", project_id: null, public_ref: "sol-new", contact_channel: "whatsapp", contact_value: phone, created_at: "2026-12-12T00:00:00Z" }] };
    const { d, client } = deps(rows, []);
    expect(await linkConversationToOrder(event, d)).toEqual({ linked: "request" });
    expect(client.updateContactAttributes).toHaveBeenCalledWith(9, {
      novi_pedido_url: "https://invitanovi.com/admin/requests/r2", novi_estado: "Solicitud", novi_referencia: "sol-new",
    });
    expect(client.setConversationLabels).toHaveBeenCalledWith(11, ["solicitud"]);
    expect(d.saveContactId).not.toHaveBeenCalled();
  });

  /** The customer of p1 left an email, so only the reference leads to the order. */
  const rowsWithoutPhone = () => {
    const rows = baseRows();
    rows.customers[0].phone = null;
    rows.requests[0] = { ...rows.requests[0], public_ref: reference, contact_channel: "email", contact_value: "ana@novi.test" };
    return rows;
  };

  it("links by the reference in the message when WhatsApp shows no phone, and asks to confirm who writes", async () => {
    const { d, client } = deps(rowsWithoutPhone(), []);
    expect(await linkConversationToOrder({ ...event, senderPhone: null, content: `Hola, mi solicitud es ${reference}` }, d)).toEqual({ linked: "project" });
    expect(d.loadRows).toHaveBeenCalledWith({ phone: null, references: [reference] });
    expect(client.updateContactAttributes).toHaveBeenCalledWith(9, expect.objectContaining({ novi_referencia: reference }));
    expect(d.saveContactId).toHaveBeenCalledWith("c1", 9);
    expect(client.sendPrivateNote.mock.calls[0][1]).toContain("Confirma que sea el cliente");
  });

  it("keeps the later messages of that customer linked, without repeating the note", async () => {
    const rows = rowsWithoutPhone(); rows.customers[0].chatwoot_contact_id = 9;
    const { d, client } = deps(rows, []);
    expect(await linkConversationToOrder({ ...event, senderPhone: null, knownReference: reference }, d)).toEqual({ linked: "project" });
    expect(client.setConversationLabels).toHaveBeenCalledWith(11, ["en-diseno"]);
    expect(client.sendPrivateNote).not.toHaveBeenCalled();
  });

  it("follows the reference in the message over an older order of the same phone", async () => {
    const rows = baseRows();
    rows.requests.push({ id: "r2", project_id: null, public_ref: reference, contact_channel: "whatsapp", contact_value: phone, created_at: "2026-12-20T00:00:00Z" });
    const { d, client } = deps(rows, []);
    expect(await linkConversationToOrder({ ...event, content: reference }, d)).toEqual({ linked: "request" });
    expect(client.updateContactAttributes).toHaveBeenCalledWith(9, expect.objectContaining({ novi_pedido_url: "https://invitanovi.com/admin/requests/r2" }));
  });

  it("falls back to the phone when the reference does not exist", async () => {
    const { d } = deps();
    expect(await linkConversationToOrder({ ...event, content: "sol-ffffffffffff" }, d)).toEqual({ linked: "project" });
    expect(d.saveContactId).toHaveBeenCalledWith("c1", 9);
  });

  it("does not replace the order's contact when someone else writes with its reference, and says so once", async () => {
    const rows = rowsWithoutPhone(); rows.customers[0].phone = "3110000000"; rows.customers[0].chatwoot_contact_id = 5;
    const first = deps(rows, []);
    await linkConversationToOrder({ ...event, content: reference }, first.d);
    expect(first.d.saveContactId).not.toHaveBeenCalled();
    expect(first.client.sendPrivateNote.mock.calls[0][1]).toContain("Confirma que sea el cliente");
    const later = deps(rows, []);
    await linkConversationToOrder({ ...event, knownReference: reference }, later.d);
    expect(later.client.sendPrivateNote).not.toHaveBeenCalled();
  });

  it("does nothing without a usable phone or a match", async () => {
    const { d, client } = deps({ ...baseRows(), customers: [], projects: [], requests: [] });
    expect(await linkConversationToOrder({ ...event, senderPhone: null }, d)).toEqual({ linked: null });
    expect(d.loadRows).not.toHaveBeenCalled();
    expect(await linkConversationToOrder(event, d)).toEqual({ linked: null });
    expect(client.updateContactAttributes).not.toHaveBeenCalled();
  });
});
