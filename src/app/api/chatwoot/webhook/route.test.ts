import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { link, db, after } = vi.hoisted(() => ({ link: vi.fn(), db: { tag: "db" }, after: vi.fn() }));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/chatwoot/linkConversation", () => ({ linkConversationToOrder: link }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: () => db }));
import { POST } from "./route";

const secret = "s".repeat(32);
const env = { NEXT_PUBLIC_SITE_URL: "https://invitanovi.com", CHATWOOT_BASE_URL: "https://chat.example", CHATWOOT_ACCOUNT_ID: "42", CHATWOOT_API_TOKEN: "tok", CHATWOOT_INBOX_ID: "7", CHATWOOT_WEBHOOK_SECRET: secret };
const url = "https://novi.test/api/chatwoot/webhook";

function signed(body: string, opts: { key?: string; timestamp?: number } = {}) {
  const ts = String(opts.timestamp ?? Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac("sha256", opts.key ?? secret).update(`${ts}.${body}`).digest("hex")}`;
  return new Request(url, { method: "POST", body, headers: { "content-type": "application/json", "x-chatwoot-timestamp": ts, "x-chatwoot-signature": signature } });
}

const incoming = JSON.stringify({
  event: "message_created", id: 55, content: "Hola, ¿cuánto cuesta?", message_type: "incoming",
  inbox: { id: 7 }, conversation: { id: 11 }, sender: { id: 9, phone_number: "+573001234567", custom_attributes: { novi_referencia: "sol-123456789abc" } },
});

/** Runs what the route left for after its answer. */
const afterAnswer = async () => { for (const [task] of after.mock.calls) await task(); };

let info: ReturnType<typeof vi.spyOn>;
beforeEach(() => { info = vi.spyOn(console, "info").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); link.mockReset(); after.mockReset(); });

it("does not exist while Chatwoot is not configured", async () => {
  expect((await POST(signed(incoming))).status).toBe(404);
});

it("rejects unsigned, wrongly signed and stale requests", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  expect((await POST(new Request(url, { method: "POST", body: incoming }))).status).toBe(401);
  expect((await POST(signed(incoming, { key: "x".repeat(32) }))).status).toBe(401);
  expect((await POST(signed(incoming, { timestamp: Math.floor(Date.now() / 1000) - 3600 }))).status).toBe(401);
});

it("rejects oversized bodies before verifying", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  expect((await POST(signed("x".repeat(300_000)))).status).toBe(413);
});

it("accepts a signed incoming message and logs ids without content or phone", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const response = await POST(signed(incoming));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ received: "message_created" });
  const logged = JSON.stringify(info.mock.calls);
  expect(logged).toContain("11");
  expect(logged).not.toContain("cuánto");
  expect(logged).not.toContain("3001234567");
});

it("ignores events from other inboxes and unknown events", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const other = JSON.stringify({ ...JSON.parse(incoming), inbox: { id: 8 } });
  expect(await (await POST(signed(other))).json()).toEqual({ received: "ignored" });
  expect(await (await POST(signed(JSON.stringify({ event: "conversation_typing_on", id: 1 })))).json()).toEqual({ received: "ignored" });
  expect(await (await POST(signed("not json"))).json()).toEqual({ received: "ignored" });
});

it("answers first and links incoming customer messages to their order afterwards", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  link.mockResolvedValue({ linked: "project" });
  expect((await POST(signed(incoming))).status).toBe(200);
  expect(link).not.toHaveBeenCalled();
  await afterAnswer();
  expect(link).toHaveBeenCalledTimes(1);
  expect(link.mock.calls[0][0]).toEqual({ contactId: 9, conversationId: 11, senderPhone: "+573001234567", content: "Hola, ¿cuánto cuesta?", knownReference: "sol-123456789abc" });
  expect(link.mock.calls[0][1]).toMatchObject({ appUrl: "https://invitanovi.com" });
});

it("does not link outgoing messages or private notes", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const base = JSON.parse(incoming);
  await POST(signed(JSON.stringify({ ...base, message_type: "outgoing", sender: { id: 2, type: "user" } })));
  await POST(signed(JSON.stringify({ ...base, private: true })));
  expect(after).not.toHaveBeenCalled();
});

it("still answers 200 when linking fails, without logging personal data", async () => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  link.mockRejectedValue(new Error("+573001234567 broke"));
  const response = await POST(signed(incoming));
  expect(response.status).toBe(200);
  await afterAnswer();
  expect(warn).toHaveBeenCalledWith("chatwoot.link_failed", { conversationId: 11 });
  expect(JSON.stringify(warn.mock.calls)).not.toContain("3001234567");
});
