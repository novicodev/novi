import { describe, expect, it } from "vitest";
import { portfolioFamilies } from "@/lib/portfolio/catalog";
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
  it("accepts a closed family, matching variant, and known event type", () => {
    expect(ServiceRequestSchema.safeParse({
      ...base,
      familySlug: "jardin-encantado",
      variantSlug: "atardecer",
      eventType: "xv",
    }).success).toBe(true);
  });
  it("rejects incomplete, unknown, or mismatched portfolio selections", () => {
    for (const selection of [
      { familySlug: "jardin-encantado" },
      { familySlug: "private-client-project", variantSlug: "atardecer" },
      { familySlug: "jardin-encantado", variantSlug: "luna-violeta" },
      { familySlug: "jardin-encantado", variantSlug: "not-a-variant" },
    ]) {
      expect(ServiceRequestSchema.safeParse({ ...base, ...selection }).success).toBe(false);
    }
  });
  it("normalizes a legacy family slug to its primary variant", () => {
    const value = normalizeServiceRequest(ServiceRequestSchema.parse({ ...base, designSlug: "vino-editorial", eventType: "xv" }));
    expect(value.familySlug).toBe("vino-editorial");
    expect(value.variantSlug).toBe("vino-tipografico");
    expect(value.designSlug).toBeUndefined();
  });
});

describe("current commercial eligibility", () => {
  it("validates every family, variant and event against request metadata", () => {
    for (const family of portfolioFamilies) {
      for (const variant of family.variants) {
        for (const eventType of ["boda", "xv", "cumpleanos", "otro", "first-communion"] as const) {
          expect(ServiceRequestSchema.safeParse({ ...base, familySlug: family.slug, variantSlug: variant.slug, eventType }).success,
            `${family.slug}/${variant.slug}/${eventType}`).toBe(family.requestEnabled !== false && family.requestEventTypes.includes(eventType));
        }
      }
    }
  });
  it("does not let the legacy alias bypass event eligibility", () => {
    expect(ServiceRequestSchema.safeParse({ ...base, designSlug: "vino-editorial" }).success).toBe(false);
  });
});
