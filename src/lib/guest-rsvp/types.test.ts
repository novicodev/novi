import { describe, expect, it } from "vitest";
import {
  GUEST_STATUSES,
  GUEST_TREATMENTS,
  type GuestContact,
  type GuestIdentity,
  type GuestRow,
  type GuestStatus,
  type GuestTreatment,
} from "./types";

describe("guest-rsvp types — GuestStatus", () => {
  it("exposes exactly the pending|confirmed|declined statuses", () => {
    expect(GUEST_STATUSES).toEqual(["pending", "confirmed", "declined"]);
    const statuses: GuestStatus[] = [...GUEST_STATUSES];
    expect(statuses).toHaveLength(3);
  });

  it("is a closed union of the three literals", () => {
    const valid: GuestStatus[] = ["pending", "confirmed", "declined"];
    expect(valid).toHaveLength(3);
    // A fourth status is NOT assignable — tsc fails if the union is open.
    // @ts-expect-error "maybe" is not a guest status
    const invalid: GuestStatus = "maybe";
    expect(invalid).toBe("maybe");
  });
});

describe("guest-rsvp types — GuestTreatment", () => {
  it("exposes exactly the a|d|fam|grupo salutations", () => {
    expect(GUEST_TREATMENTS).toEqual(["a", "d", "fam", "grupo"]);
    const valid: GuestTreatment[] = ["a", "d", "fam", "grupo"];
    expect(valid).toHaveLength(4);
    // @ts-expect-error "x" is not a guest treatment
    const invalid: GuestTreatment = "x";
    expect(invalid).toBe("x");
  });
});

describe("guest-rsvp types — GuestContact", () => {
  it("allows email-only, phone-only and no contact", () => {
    const emailOnly: GuestContact = { email: "ana@x.com" };
    const phoneOnly: GuestContact = { phone: "+54 11 5555" };
    const none: GuestContact = {};
    expect(emailOnly.email).toBe("ana@x.com");
    expect(phoneOnly.phone).toBe("+54 11 5555");
    expect(none).toEqual({});
  });
});

describe("guest-rsvp types — GuestIdentity", () => {
  it("models the RPC identity shape (name, slug, treatment) — slug is the page context", () => {
    const identity: GuestIdentity = {
      name: "Ana",
      slug: "ana-xv",
      treatment: "a",
    };
    expect(identity).toEqual({ name: "Ana", slug: "ana-xv", treatment: "a" });
  });

  it("allows a null treatment (RPC returns the nullable column as-is)", () => {
    const identity: GuestIdentity = { name: "Ana", slug: "ana-xv", treatment: null };
    expect(identity.treatment).toBeNull();
  });
});

describe("guest-rsvp types — GuestRow", () => {
  it("models the guests table row shape (slug-keyed, no event FK, cupos seats)", () => {
    const row: GuestRow = {
      id: "row-1",
      slug: "ana-xv",
      token: "a".repeat(24),
      name: "Ana",
      email: null,
      phone: "+54 11 5555",
      cupos: 2,
      treatment: "a",
      status: "pending",
      created_at: "2026-08-25T00:00:00Z",
      updated_at: "2026-08-25T00:00:00Z",
    };
    expect(row.status).toBe("pending");
    expect(row.slug).toBe("ana-xv");
    expect(row.cupos).toBe(2);
    expect(row.treatment).toBe("a");
    expect(row.email).toBeNull();
    expect(row.token).toHaveLength(24);
  });
});
