import { beforeEach, describe, expect, it, vi } from "vitest";
const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({ from: vi.fn(() => ({ insert })) })) }));
import { submitServiceRequest } from "./service-requests";
import { createRequestReference } from "@/lib/service-requests";

const input = { contactName: "Ana Pérez", contactChannel: "whatsapp", contactValue: "+54 9 11 5555-0101", eventType: "boda", eventDate: "2030-06-15", message: "Celebración íntima", consent: true, honeypot: "", idempotencyKey: "request-key-12345678" };
describe("submitServiceRequest", () => {
  beforeEach(() => { insert.mockReset(); insert.mockResolvedValue({ error: null }); });
  it("inserts only public fields and confirms", async () => {
    const result = await submitServiceRequest(input);
    expect(result).toEqual({ success: true, data: { reference: createRequestReference(input.idempotencyKey) } });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ contact_name: "Ana Pérez", source: "landing" }));
    expect(insert.mock.calls[0][0]).not.toHaveProperty("status");
  });
  it("confirms an idempotent duplicate without a second read", async () => {
    insert.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    expect(await submitServiceRequest(input)).toEqual({ success: true, data: { reference: createRequestReference(input.idempotencyKey) } });
  });
  it("returns a safe persistence error without WhatsApp", async () => {
    insert.mockResolvedValue({ error: { code: "PGRST500", message: "secret database detail" } });
    const result = await submitServiceRequest({ ...input, idempotencyKey: "request-key-87654321" });
    expect(result).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" }); expect(JSON.stringify(result)).not.toContain("secret database detail");
  });
  it("rejects invalid input and honeypot before persistence", async () => {
    expect(await submitServiceRequest({ ...input, consent: false })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await submitServiceRequest({ ...input, honeypot: "filled" })).toMatchObject({ success: false, code: "ABUSE_REJECTED" }); expect(insert).not.toHaveBeenCalled();
  });
});
