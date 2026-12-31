import { describe, expect, it, vi } from "vitest";
import { ChatwootError, createChatwootClient } from "./client";
import type { ChatwootConfig } from "./config";

const config: ChatwootConfig = { baseUrl: "https://chat.example", accountId: 42, apiToken: "tok", inboxId: 7, webhookSecret: "s".repeat(32) };
const base = "https://chat.example/api/v1/accounts/42";

function fakeFetch(...responses: unknown[]) {
  const fn = vi.fn(async (...args: [string, RequestInit?]) => {
    void args;
    const next = responses.shift();
    if (next instanceof Response) return next;
    return new Response(JSON.stringify(next ?? {}), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  return fn;
}
const call = (fn: ReturnType<typeof fakeFetch>, i: number) => {
  const [url, init] = fn.mock.calls[i];
  return { url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) : undefined };
};

describe("contacts", () => {
  it("finds a contact only on an exact phone match, with bearer auth", async () => {
    const fetch = fakeFetch({ payload: [{ id: 1, phone_number: "+5730012345670" }, { id: 2, phone_number: "+573001234567" }] });
    const contact = await createChatwootClient(config, fetch).findContactByPhone("+573001234567");
    expect(contact).toEqual({ id: 2, phoneNumber: "+573001234567" });
    const c = call(fetch, 0);
    expect(c.url).toBe(`${base}/contacts/search?q=%2B573001234567`);
    expect(c.headers.get("authorization")).toBe("Bearer tok");
  });

  it("creates the contact in the WhatsApp inbox when none matches", async () => {
    const fetch = fakeFetch({ payload: [] }, { payload: { contact: { id: 9, phone_number: "+573001234567" } } });
    const contact = await createChatwootClient(config, fetch).ensureContact({ name: "Ana", phoneNumber: "+573001234567" });
    expect(contact.id).toBe(9);
    expect(call(fetch, 1)).toMatchObject({ url: `${base}/contacts`, method: "POST", body: { inbox_id: 7, name: "Ana", phone_number: "+573001234567" } });
  });

  it("merges custom attributes on the contact", async () => {
    const fetch = fakeFetch({ payload: { id: 9 } });
    await createChatwootClient(config, fetch).updateContactAttributes(9, { novi_estado: "En diseño" });
    expect(call(fetch, 0)).toMatchObject({ url: `${base}/contacts/9`, method: "PUT", body: { custom_attributes: { novi_estado: "En diseño" } } });
  });
});

describe("conversations", () => {
  it("reuses the newest unresolved conversation of the configured inbox", async () => {
    const fetch = fakeFetch({ payload: [
      { id: 3, inbox_id: 8, status: "open", last_activity_at: 300 },
      { id: 4, inbox_id: 7, status: "resolved", last_activity_at: 200 },
      { id: 5, inbox_id: 7, status: "open", last_activity_at: 100 },
      { id: 6, inbox_id: 7, status: "pending", last_activity_at: 150 },
    ] });
    expect(await createChatwootClient(config, fetch).ensureConversation({ contactId: 9, phoneNumber: "+573001234567" })).toEqual({ id: 6 });
    expect(call(fetch, 0).url).toBe(`${base}/contacts/9/conversations`);
  });

  it("opens a conversation with the WhatsApp source id when none is unresolved", async () => {
    const fetch = fakeFetch({ payload: [{ id: 4, inbox_id: 7, status: "resolved", last_activity_at: 1 }] }, { id: 11 });
    expect(await createChatwootClient(config, fetch).ensureConversation({ contactId: 9, phoneNumber: "+573001234567" })).toEqual({ id: 11 });
    expect(call(fetch, 1)).toMatchObject({ url: `${base}/conversations`, method: "POST", body: { inbox_id: 7, contact_id: 9, source_id: "573001234567" } });
  });

  it("reads conversation labels", async () => {
    const fetch = fakeFetch({ payload: ["vip", "en-diseno"] });
    expect(await createChatwootClient(config, fetch).getConversationLabels(11)).toEqual(["vip", "en-diseno"]);
    expect(call(fetch, 0)).toMatchObject({ url: `${base}/conversations/11/labels`, method: "GET" });
  });

  it("replaces conversation labels", async () => {
    const fetch = fakeFetch({ payload: ["en-diseno"] });
    await createChatwootClient(config, fetch).setConversationLabels(11, ["en-diseno"]);
    expect(call(fetch, 0)).toMatchObject({ url: `${base}/conversations/11/labels`, method: "POST", body: { labels: ["en-diseno"] } });
  });
});

describe("messages", () => {
  it("sends outgoing text and private notes", async () => {
    const fetch = fakeFetch({ id: 100 }, { id: 101 });
    const client = createChatwootClient(config, fetch);
    expect(await client.sendText(11, "Hola")).toEqual({ id: 100 });
    expect(await client.sendPrivateNote(11, "Borrador")).toEqual({ id: 101 });
    expect(call(fetch, 0)).toMatchObject({ url: `${base}/conversations/11/messages`, method: "POST", body: { content: "Hola", message_type: "outgoing", private: false } });
    expect(call(fetch, 1).body).toMatchObject({ content: "Borrador", private: true });
  });

  it("sends an approved WhatsApp template with its body parameters", async () => {
    const fetch = fakeFetch({ id: 102 });
    await createChatwootClient(config, fetch).sendTemplate(11, {
      name: "novi_anticipo_recibido", category: "UTILITY", language: "es", content: "Recibimos tu anticipo, Ana.", body: { "1": "Ana" },
    });
    expect(call(fetch, 0).body).toEqual({
      content: "Recibimos tu anticipo, Ana.",
      message_type: "outgoing",
      private: false,
      template_params: { name: "novi_anticipo_recibido", category: "UTILITY", language: "es", processed_params: { body: { "1": "Ana" } } },
    });
  });
});

it("raises a ChatwootError with status and path but no response body", async () => {
  const fetch = fakeFetch(new Response("secret customer data", { status: 422 }));
  const error = await createChatwootClient(config, fetch).sendText(11, "Hola").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ChatwootError);
  expect(error).toMatchObject({ status: 422, path: "/conversations/11/messages" });
  expect(String((error as Error).message)).not.toContain("secret");
});

it("rejects malformed responses", async () => {
  const fetch = fakeFetch({ unexpected: true });
  await expect(createChatwootClient(config, fetch).sendText(11, "Hola")).rejects.toBeInstanceOf(ChatwootError);
});
