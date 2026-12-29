import { describe, expect, it } from "vitest";
import { guestGreeting, namesGuest } from "./greeting";

const guest = { name: "Familia Pérez", treatment: "fam" };
const noviRsvp = { payload: { version: 1, source: "invitation-token" }, fallback: "generic" };

describe("the name of the guest on the cover", () => {
  it("is there when the invitation was published with it", () => {
    expect(guestGreeting({ guest, capabilities: { noviRsvp: { ...noviRsvp, payload: { ...noviRsvp.payload, greeting: true } } } })).toBe("Querida familia Pérez");
    expect(guestGreeting({ guest: { name: "Tía Mónica" }, capabilities: {} })).toBe("Para Tía Mónica");
  });
  it("never appears by itself in one already published, nor in the general link", () => {
    expect(namesGuest({ noviRsvp })).toBe(false);
    expect(guestGreeting({ guest, capabilities: { noviRsvp } })).toBe("");
    expect(guestGreeting({ guest: null, capabilities: {} })).toBe("");
  });
});
