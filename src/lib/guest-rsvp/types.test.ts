import { describe, expect, it } from "vitest";
import {
  GUEST_STATUSES,
  type GuestContact,
  type GuestIdentity,
  type GuestRow,
  type GuestStatus,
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
  it("models the RPC identity shape (name, eventId, eventSlug)", () => {
    const identity: GuestIdentity = {
      name: "Ana",
      eventId: "evt-1",
      eventSlug: "ana-xv",
    };
    expect(identity).toEqual({ name: "Ana", eventId: "evt-1", eventSlug: "ana-xv" });
  });
});

describe("guest-rsvp types — GuestRow", () => {
  it("models the guests table row shape", () => {
    const row: GuestRow = {
      id: "row-1",
      event_id: "evt-1",
      token: "a".repeat(24),
      name: "Ana",
      email: null,
      phone: "+54 11 5555",
      status: "pending",
      created_at: "2026-08-25T00:00:00Z",
      updated_at: "2026-08-25T00:00:00Z",
    };
    expect(row.status).toBe("pending");
    expect(row.event_id).toBe("evt-1");
    expect(row.email).toBeNull();
    expect(row.token).toHaveLength(24);
  });
});
