import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { findReference, parseChatwootEvent, verifyChatwootSignature } from "./webhook";

const secret = "s".repeat(32);
const sign = (timestamp: string, body: string, key = secret) => `sha256=${createHmac("sha256", key).update(`${timestamp}.${body}`).digest("hex")}`;
const now = 1_766_160_000;

describe("verifyChatwootSignature", () => {
  const body = JSON.stringify({ event: "message_created" });
  const ts = String(now);

  it("accepts the HMAC of timestamp and raw body", () => {
    expect(verifyChatwootSignature({ secret, rawBody: body, timestamp: ts, signature: sign(ts, body), nowSeconds: now })).toBe(true);
  });

  it("rejects missing, malformed, wrong-key, altered-body and stale signatures", () => {
    const cases = [
      { timestamp: ts, signature: null },
      { timestamp: null, signature: sign(ts, body) },
      { timestamp: ts, signature: "sha256=zz" },
      { timestamp: ts, signature: sign(ts, body).replace("sha256=", "") },
      { timestamp: ts, signature: sign(ts, body, "x".repeat(32)) },
      { timestamp: ts, signature: sign(ts, `${body} `) },
      { timestamp: String(now - 301), signature: sign(String(now - 301), body) },
      { timestamp: String(now + 301), signature: sign(String(now + 301), body) },
      { timestamp: "abc", signature: sign("abc", body) },
    ];
    for (const c of cases) expect(verifyChatwootSignature({ secret, rawBody: body, nowSeconds: now, ...c })).toBe(false);
  });
});

describe("parseChatwootEvent", () => {
  it("reads an incoming message with its conversation, contact and inbox", () => {
    const event = parseChatwootEvent({
      event: "message_created", id: 55, content: "Hola", message_type: "incoming", private: false,
      inbox: { id: 7, name: "WhatsApp" },
      conversation: { id: 11, display_id: 3, status: "open", contact_inbox: { source_id: "573001234567" } },
      sender: { id: 9, name: "Ana", phone_number: "+573001234567", type: "contact" },
      account: { id: 42 },
    });
    expect(event).toEqual({ kind: "message_created", messageId: 55, conversationId: 11, inboxId: 7, contactId: 9,
      direction: "incoming", isPrivate: false, content: "Hola", senderPhone: "+573001234567", knownReference: null });
  });

  it("reads the reference an earlier link left on the contact", () => {
    const message = { event: "message_created", id: 58, content: "Hola", message_type: "incoming", conversation: { id: 11, inbox_id: 7 } };
    const from = (custom_attributes: unknown) => parseChatwootEvent({ ...message, sender: { id: 9, phone_number: null, custom_attributes } });
    expect(from({ novi_referencia: "sol-123456789abc" })).toMatchObject({ contactId: 9, senderPhone: null, knownReference: "sol-123456789abc" });
    for (const other of [{ novi_referencia: "" }, { novi_referencia: 5 }, null, undefined]) expect(from(other)).toMatchObject({ contactId: 9, knownReference: null });
  });

  it("recognizes the customer in the payload Chatwoot really sends, which has no sender type", () => {
    const message = { event: "message_created", id: 57, content: "Hola", conversation: { id: 11, inbox_id: 7 } };
    const contact = { id: 9, name: "Ana", phone_number: "+573001234567", contact_type: "lead", custom_attributes: {} };
    expect(parseChatwootEvent({ ...message, message_type: "incoming", sender: contact })).toMatchObject({ contactId: 9, senderPhone: "+573001234567" });
    expect(parseChatwootEvent({ ...message, message_type: "outgoing", sender: contact })).toMatchObject({ contactId: null, senderPhone: null });
    for (const type of ["user", "agent_bot"]) {
      expect(parseChatwootEvent({ ...message, message_type: "incoming", sender: { id: 2, type } })).toMatchObject({ contactId: null });
    }
  });

  it("accepts the integer message_type form and a missing phone", () => {
    const event = parseChatwootEvent({ event: "message_created", id: 56, content: null, message_type: 1, conversation: { id: 11, inbox_id: 7 }, sender: { id: 2, type: "user" } });
    expect(event).toMatchObject({ kind: "message_created", direction: "outgoing", inboxId: 7, contactId: null, content: "", senderPhone: null });
  });

  it("reads conversation status changes", () => {
    expect(parseChatwootEvent({ event: "conversation_status_changed", id: 11, status: "resolved", inbox_id: 7 }))
      .toEqual({ kind: "conversation_status_changed", conversationId: 11, inboxId: 7, status: "resolved" });
  });

  it("ignores other or malformed events", () => {
    for (const payload of [null, "x", {}, { event: "conversation_typing_on", id: 1 }, { event: "message_created" }, { event: "message_created", id: 1, conversation: {} }]) {
      expect(parseChatwootEvent(payload)).toEqual({ kind: "ignored" });
    }
  });
});

describe("findReference", () => {
  it("finds the site's reference inside the message, however it was typed", () => {
    expect(findReference("Hola, quiero continuar con mi solicitud SOL-123456789ABC.")).toBe("sol-123456789abc");
  });

  it("ignores text without a complete reference", () => {
    for (const text of [null, "", "Hola", "sol-123", "sol-123456789abcdef", "sol-zzzzzzzzzzzz"]) expect(findReference(text)).toBeNull();
  });
});
