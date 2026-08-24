import { describe, expect, it } from "vitest";
import { ServiceRequestSchema, normalizeServiceRequest } from "./service-request";

const base = { contactName: " Ana Pérez ", contactChannel: "whatsapp", contactValue: " +54 9 11 5555-0101 ", eventType: "boda", eventDate: "2030-06-15", message: "Celebración íntima", consent: true, honeypot: "", idempotencyKey: "request-key-12345678" };
describe("service request schema", () => {
  it("normalizes valid public data and strips internal fields", () => {
    const value = normalizeServiceRequest(ServiceRequestSchema.parse({ ...base, eventId: "secret" }));
    expect(value.contactName).toBe("Ana Pérez"); expect(value.contactValue).toBe("+54 9 11 5555-0101");
    expect(value).not.toHaveProperty("eventId");
  });
  it("rejects invalid contact", () => expect(ServiceRequestSchema.safeParse({ ...base, contactValue: "not-a-phone" }).success).toBe(false));
  it("rejects unknown type, malformed date, missing consent, and long text", () => {
    const result = ServiceRequestSchema.safeParse({ ...base, eventType: "conference", eventDate: "15/06/2030", consent: false, message: "x".repeat(501) });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["eventType", "eventDate", "consent", "message"]));
  });
  it("accepts email without optional brief", () => expect(ServiceRequestSchema.safeParse({ ...base, contactChannel: "email", contactValue: "client@example.com", eventDate: undefined, message: undefined }).success).toBe(true));
  it("rejects markup", () => expect(ServiceRequestSchema.safeParse({ ...base, message: "<script>alert(1)</script>" }).success).toBe(false));
  it("rejects dates that do not exist", () => expect(ServiceRequestSchema.safeParse({ ...base, eventDate: "2030-02-31" }).success).toBe(false));
});
