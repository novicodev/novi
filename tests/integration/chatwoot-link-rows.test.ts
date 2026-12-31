import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { anonClient, serviceClient } from "./helpers";
import { createFixtureProject } from "./project-fixtures";
vi.mock("server-only", () => ({}));
import { loadLinkRows, saveCustomerContactId } from "@/lib/chatwoot/linkRows";
import { linkConversationToOrder } from "@/lib/chatwoot/linkConversation";

const randomMobile = () => `3${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

describe("Chatwoot conversation linking (#387)", () => {
  it("finds the order of a phone stored as free text and remembers the Chatwoot contact privately", async () => {
    const db = serviceClient();
    const project = await createFixtureProject(db, "chatwoot-link", "in_progress");
    const { data: row } = await db.from("projects").select("customer_id").eq("id", project.id).single();
    const mobile = randomMobile();
    const pretty = `${mobile.slice(0, 3)} ${mobile.slice(3, 6)} ${mobile.slice(6)}`;
    expect((await db.from("customers").update({ phone: pretty }).eq("id", row!.customer_id)).error).toBeNull();

    const rows = await loadLinkRows(db as never, { phone: `+57${mobile}`, references: [] });
    expect(rows.customers.map((c) => c.id)).toEqual([row!.customer_id]);
    expect(rows.projects.map((p) => p.id)).toEqual([project.id]);
    expect(rows.orders).toHaveLength(1);

    const client = {
      updateContactAttributes: vi.fn(async () => {}),
      getConversationLabels: vi.fn(async () => [] as string[]),
      setConversationLabels: vi.fn(async () => {}),
      sendPrivateNote: vi.fn(async () => ({ id: 1 })),
    };
    const contactId = Math.floor(Math.random() * 1e9) + 1;
    await linkConversationToOrder({ contactId, conversationId: 5, senderPhone: `+57${mobile}`, content: "Hola", knownReference: null }, {
      client,
      loadRows: (lookup) => loadLinkRows(db as never, lookup),
      saveContactId: (customerId, id) => saveCustomerContactId(db as never, customerId, id),
      appUrl: "https://novi.test",
    });
    expect(client.updateContactAttributes).toHaveBeenCalledWith(contactId, expect.objectContaining({ novi_pedido_url: `https://novi.test/admin/projects/${project.id}`, novi_estado: "Pendiente de pago" }));
    const { data: saved } = await db.from("customers").select("chatwoot_contact_id").eq("id", row!.customer_id).single();
    expect(saved!.chatwoot_contact_id).toBe(contactId);

    const { data: anonRows } = await anonClient().from("customers").select("chatwoot_contact_id").eq("id", row!.customer_id);
    expect(anonRows ?? []).toHaveLength(0);
  });

  it("finds the order by its request reference when the customer left no phone", async () => {
    const db = serviceClient();
    const project = await createFixtureProject(db, "chatwoot-reference", "in_progress");
    const { data: row } = await db.from("projects").select("customer_id").eq("id", project.id).single();
    const hash = randomBytes(32).toString("hex");
    const reference = `sol-${hash.slice(0, 12)}`;
    expect((await db.from("service_requests").insert({
      public_ref: reference, idempotency_hash: hash, project_id: project.id,
      contact_name: "Ana", contact_channel: "email", contact_value: "ana@novi.test", event_type: "xv", source: "landing", consent_at: new Date().toISOString(),
    })).error).toBeNull();

    const rows = await loadLinkRows(db as never, { phone: null, references: [reference] });
    expect(rows.customers.map((c) => c.id)).toEqual([row!.customer_id]);
    expect(rows.projects.map((p) => p.id)).toContain(project.id);
    expect(rows.requests.map((r) => r.public_ref)).toEqual([reference]);
  });
});
