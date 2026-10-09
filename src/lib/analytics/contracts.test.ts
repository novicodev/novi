import { describe, expect, it } from "vitest";
import { AttributionSchema, PublicEventSchema, firstAttribution, ConversionEvidenceSchema, metaPurchase } from "./contracts";

describe("commercial analytics contract", () => {
  it("keeps the first campaign and leaves direct traffic absent", () => {
    expect(firstAttribution(null, new URLSearchParams())).toBeNull();
    const first = firstAttribution(null, new URLSearchParams("utm_campaign=first&utm_source=meta"));
    expect(firstAttribution(first, new URLSearchParams("utm_campaign=second"))).toEqual(first);
    expect(firstAttribution(null, new URLSearchParams("utm_source=https://private.invalid/?token=secret"))).toBeNull();
    expect(AttributionSchema.safeParse({ contact: "private" }).success).toBe(false);
  });
  it("rejects unconsented advertising IDs, arbitrary fields and forged financial events", () => {
    expect(AttributionSchema.safeParse({ fbclid: "abc" }).success).toBe(false);
    expect(AttributionSchema.safeParse({ _fbp: "arbitrary", advertising_consent: true }).success).toBe(false);
    expect(AttributionSchema.safeParse({ fbclid: "new", _fbc: "fb.1.1791403200000.old", advertising_consent: true }).success).toBe(false);
    expect(PublicEventSchema.safeParse({ name: "PaymentConfirmed", occurrenceId: crypto.randomUUID(), payload: {} }).success).toBe(false);
    expect(PublicEventSchema.safeParse({ name: "ViewCatalog", occurrenceId: crypto.randomUUID(), payload: { email: "private" } }).success).toBe(false);
  });
  it("maps only validated frozen conversion evidence to an opaque Purchase", () => {
    const converted = { criterion: "agreed-payment-v1", threshold: 50, order_total: 100, quoted_total: 120, amount_paid: 60, conversion_value: 60, currency: "COP" };
    expect(metaPurchase(crypto.randomUUID(), converted)).toMatchObject({ name: "Purchase", value: 60, currency: "COP" });
    expect(ConversionEvidenceSchema.safeParse({ ...converted, conversion_value: 100 }).success).toBe(false);
    expect(ConversionEvidenceSchema.safeParse({ ...converted, amount_paid: 0, conversion_value: 0 }).success).toBe(false);
    expect(ConversionEvidenceSchema.safeParse({ ...converted, threshold: 100 }).success).toBe(false);
    expect(ConversionEvidenceSchema.safeParse({ ...converted, contact: "private" }).success).toBe(false);
    expect(() => metaPurchase("internal-order-id", converted)).toThrow();
  });
});
