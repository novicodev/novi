import { describe, expect, it } from "vitest";
import {
  guestAccessError,
  emptyGuestDraft,
  guestDraft,
  parseGuestDraft,
  filterGuests,
  summarizeGuests,
  whatsappDigits,
  whatsappUrl,
  invitationMessage,
  isPlural,
  reminderMessage,
  sortGuests,
  invitationUrl,
} from "./guests";
import type { OrganizerGuest } from "./guests";

const guest: OrganizerGuest = {
  id: "one",
  name: "José y María",
  phone: "+57 300 123 4567",
  cupos: 3,
  treatment: "fam",
  status: "confirmed",
  token: "A".repeat(24),
};

describe("organizer guest presentation", () => {
  it("searches names without accents and phones without formatting, within the selected response", () => {
    const pending = { ...guest, id: "two", name: "Alma", status: "pending" as const };
    expect(filterGuests([guest, pending], "jose maria", "all")).toEqual([guest]);
    expect(filterGuests([guest], "3001234567", "confirmed")).toEqual([guest]);
    expect(filterGuests([guest], "jose", "pending")).toEqual([]);
    expect(filterGuests([guest], "JOSÉ", "all")).toEqual([guest]);
  });
  it("counts guests and assigned seats separately without depending on a filter", () => {
    expect(
      summarizeGuests([
        guest,
        { ...guest, id: "two", status: "pending", cupos: 2 },
        { ...guest, id: "three", status: "declined", cupos: 1 },
      ]),
    ).toEqual({
      total: 3,
      seats: 6,
      pending: 1,
      confirmed: 1,
      declined: 1,
      people: { pending: 2, confirmed: 3, declined: 1 },
    });
  });
});

describe("organizer phone and form validation", () => {
  it("stores a canonical international number from the chosen country or a pasted full number", () => {
    const draft = { ...emptyGuestDraft(), name: "Ana", phone: "300 123 4567" };
    expect(parseGuestDraft(draft)).toMatchObject({
      success: true,
      data: { phone: "+573001234567", cupos: 1, treatment: null },
    });
    expect(parseGuestDraft({ ...draft, phone: "+34 612 345 678" })).toMatchObject({
      success: true,
      data: { phone: "+34612345678" },
    });
  });
  it("reports field errors and preserves ambiguous legacy phone numbers on unrelated edits", () => {
    expect(
      parseGuestDraft({ ...emptyGuestDraft(), name: "  ", cupos: "0", phone: "123" }),
    ).toMatchObject({
      success: false,
      errors: {
        name: expect.any(String),
        cupos: expect.any(String),
        phone: expect.any(String),
      },
    });
    const old = { ...guest, phone: "3001234567" };
    expect(whatsappDigits(old.phone)).toBeNull();
    const draft = { ...guestDraft(old), name: "Familia revisada" };
    expect(parseGuestDraft(draft, old)).toMatchObject({
      success: true,
      data: { phone: "3001234567" },
    });
    expect(parseGuestDraft({ ...draft, countryCode: "57" }, old)).toMatchObject({
      success: true,
      data: { phone: "+573001234567" },
    });
  });
  it("does not confuse empty seats with zero or accept fractional seats", () => {
    for (const cupos of ["", "0", "1.5", "1000"]) {
      expect(parseGuestDraft({ ...emptyGuestDraft(), name: "Ana", cupos })).toMatchObject({
        success: false,
        errors: { cupos: expect.any(String) },
      });
    }
  });
});

describe("individual WhatsApp links", () => {
  it("accepts explicit international notation and rejects ambiguous or malformed numbers", () => {
    expect(whatsappDigits("+57 (300) 123-4567")).toBe("573001234567");
    expect(whatsappDigits("0034 612 345 678")).toBe("34612345678");
    for (const phone of [
      null,
      "",
      "3001234567",
      "+0 123456789",
      "+57 123 ext 9",
      "+" + "1".repeat(16),
    ])
      expect(whatsappDigits(phone)).toBeNull();
  });
  it("encodes names and the personalized link once, with no automatic delivery state", () => {
    const link = "https://invitanovi.com/boda?invitacion=" + guest.token;
    const message = invitationMessage(guest.name, "Boda de José & María", link);
    const url = new URL(whatsappUrl(guest.phone, message)!);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/573001234567");
    expect(url.searchParams.get("text")).toContain(link);
    expect(url.searchParams.get("text")).toContain("Boda de José & María");
    expect(new URL(whatsappUrl(guest.phone)!).searchParams.has("text")).toBe(false);
  });
  it("keeps Astro routing and guest tokens, rejecting metadata for another account", () => {
    const config = {
      slug: "boda",
      fallbackSiteUrl: "https://invitanovi.com",
      deploymentRef: "https://boda.example",
      routeRef: "/invitacion",
    };
    expect(invitationUrl(config, "boda", guest.token)).toBe(
      "https://boda.example/invitacion?invitacion=" + guest.token,
    );
    expect(invitationUrl(config, "otra", guest.token)).toBeNull();
    expect(invitationUrl(null, "boda", guest.token)).toBeNull();
  });
});


describe("guest access evidence", () => {
  it("distinguishes unavailable verification from a denied activation", () => {
    expect(guestAccessError(null, { code: "network" })).toContain("verificar");
    expect(guestAccessError(false, null)).toContain("activación");
    expect(guestAccessError(true, null)).toBeNull();
    expect(guestAccessError(null, null)).toContain("verificar");
  });
});

describe("messages of the host", () => {
  it("speaks in plural to a couple, a family or a group", () => {
    expect(isPlural({ cupos: 1, treatment: "a" })).toBe(false);
    expect(isPlural({ cupos: 2, treatment: null })).toBe(true);
    expect(isPlural({ cupos: 1, treatment: "fam" })).toBe(true);
    const link = "https://novi.test/los-xv?invitacion=abc";
    expect(invitationMessage("Laura", "Los XV de Ana", link)).toContain("Te compartimos tu invitación para Los XV de Ana");
    expect(invitationMessage("Familia Ríos", null, link, true)).toContain("Les compartimos su invitación:");
    expect(reminderMessage("Laura", "Los XV de Ana", link)).toContain("¿Nos confirmas si puedes acompañarnos en Los XV de Ana?");
    expect(reminderMessage("Familia Ríos", null, link, true)).toContain(`¿Nos confirman si pueden acompañarnos? Pueden responder desde su invitación:\n${link}`);
  });
  it("orders names as people look for them", () => {
    const named = (name: string) => ({ ...guest, id: name, name });
    expect(sortGuests([named("Óscar"), named("ana"), named("Zoe"), named("Olga")]).map(({ name }) => name)).toEqual(["ana", "Olga", "Óscar", "Zoe"]);
  });
});
