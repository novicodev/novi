import { describe, expect, it } from "vitest";
import { GuestInputSchema, GuestStatusSchema } from "./schemas";
import { GUEST_STATUSES } from "./types";

describe("guest-rsvp schemas — GuestInputSchema", () => {
  it("accepts a name with optional email", () => {
    const result = GuestInputSchema.safeParse({ name: "Ana María", email: "ana@x.com" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Ana María");
      expect(result.data.email).toBe("ana@x.com");
      expect(result.data.phone).toBeUndefined();
    }
  });

  it("accepts a name with optional phone", () => {
    const result = GuestInputSchema.safeParse({ name: "Juan", phone: "+54 11 5555" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phone).toBe("+54 11 5555");
    }
  });

  it("accepts a bare name (contact optional, matches DB nullable columns)", () => {
    const result = GuestInputSchema.safeParse({ name: "Juan" });
    expect(result.success).toBe(true);
  });

  it("accepts name at the 120-char boundary", () => {
    expect(GuestInputSchema.safeParse({ name: "a".repeat(120) }).success).toBe(true);
  });

  it("rejects a missing or whitespace-only name", () => {
    expect(GuestInputSchema.safeParse({}).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("rejects a name longer than 120 chars", () => {
    const result = GuestInputSchema.safeParse({ name: "a".repeat(121) });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed email format", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", email: "not-an-email" }).success).toBe(
      false
    );
    expect(GuestInputSchema.safeParse({ name: "Ana", email: "ana@x@y.com" }).success).toBe(
      false
    );
  });

  it("rejects an email shorter than 3 or longer than 160 chars", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", email: "ab" }).success).toBe(false);
    expect(
      GuestInputSchema.safeParse({ name: "Ana", email: `${"a".repeat(155)}@x.com` }).success
    ).toBe(false);
  });

  it("rejects a phone shorter than 3 chars", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "+5" }).success).toBe(false);
  });

  it("rejects a phone with no digits at all (punctuation-only garbage)", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "+++" }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "---" }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "()()" }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "(+)" }).success).toBe(false);
  });

  it("accepts a phone containing at least one digit", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "+54 11 5555" }).success).toBe(true);
    expect(GuestInputSchema.safeParse({ name: "Ana", phone: "555-1234" }).success).toBe(true);
  });

  it("accepts explicit null contacts", () => {
    const result = GuestInputSchema.safeParse({ name: "Ana", email: null, phone: null });
    expect(result.success).toBe(true);
  });

  it("defaults cupos to 1 when omitted (name-only line)", () => {
    const result = GuestInputSchema.safeParse({ name: "Juan" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.cupos).toBe(1);
    }
  });

  it("accepts an explicit cupos between 1 and 999", () => {
    const result = GuestInputSchema.safeParse({ name: "Ana", cupos: 3 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.cupos).toBe(3);
    }
    expect(GuestInputSchema.safeParse({ name: "Ana", cupos: 999 }).success).toBe(true);
  });

  it("rejects cupos below 1, above 999, and non-integers", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", cupos: 0 }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", cupos: -2 }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", cupos: 1000 }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", cupos: 1.5 }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", cupos: "3" }).success).toBe(false);
  });

  it("accepts a treatment in a|d|fam|grupo and null/absent", () => {
    for (const treatment of ["a", "d", "fam", "grupo"]) {
      const result = GuestInputSchema.safeParse({ name: "Ana", treatment });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.treatment).toBe(treatment);
      }
    }
    expect(GuestInputSchema.safeParse({ name: "Ana", treatment: null }).success).toBe(true);
    const absent = GuestInputSchema.safeParse({ name: "Ana" });
    expect(absent.success).toBe(true);
    if (absent.success) {
      expect(absent.data.treatment).toBeUndefined();
    }
  });

  it("rejects a treatment outside a|d|fam|grupo", () => {
    expect(GuestInputSchema.safeParse({ name: "Ana", treatment: "x" }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", treatment: "señora" }).success).toBe(false);
    expect(GuestInputSchema.safeParse({ name: "Ana", treatment: 1 }).success).toBe(false);
  });
});

describe("guest-rsvp schemas — GuestStatusSchema", () => {
  it("accepts the three statuses of the DB CHECK", () => {
    for (const status of GUEST_STATUSES) {
      expect(GuestStatusSchema.safeParse(status).success).toBe(true);
    }
  });

  it("rejects any other status", () => {
    expect(GuestStatusSchema.safeParse("maybe").success).toBe(false);
    expect(GuestStatusSchema.safeParse("yes").success).toBe(false);
    expect(GuestStatusSchema.safeParse("").success).toBe(false);
  });
});
