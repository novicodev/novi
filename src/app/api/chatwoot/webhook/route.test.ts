import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const secret = "s".repeat(32);
const env = { CHATWOOT_BASE_URL: "https://chat.example", CHATWOOT_ACCOUNT_ID: "42", CHATWOOT_API_TOKEN: "tok", CHATWOOT_INBOX_ID: "7", CHATWOOT_WEBHOOK_SECRET: secret };
const url = "https://novi.test/api/chatwoot/webhook";

function signed(body: string, opts: { key?: string; timestamp?: number } = {}) {
  const ts = String(opts.timestamp ?? Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac("sha256", opts.key ?? secret).update(`${ts}.${body}`).digest("hex")}`;
  return new Request(url, { method: "POST", body, headers: { "content-type": "application/json", "x-chatwoot-timestamp": ts, "x-chatwoot-signature": signature } });
}

const incoming = JSON.stringify({
  event: "message_created", id: 55, content: "Hola, ¿cuánto cuesta?", message_type: "incoming",
  inbox: { id: 7 }, conversation: { id: 11 }, sender: { id: 9, type: "contact", phone_number: "+573001234567" },
});

let info: ReturnType<typeof vi.spyOn>;
beforeEach(() => { info = vi.spyOn(console, "info").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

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
