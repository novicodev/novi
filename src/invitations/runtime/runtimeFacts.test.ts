import { describe, expect, it, vi } from "vitest";
import { defaultConfig } from "@/templates/basic-event-v1/config";
import { resolveRuntimeFacts } from "./runtimeFacts";
import { fingerprintRuntimeSource } from "./sourceFingerprint";

vi.mock("server-only", () => ({}));

function config() {
  return structuredClone(defaultConfig);
}

describe("resolveRuntimeFacts", () => {
  it("projects reachable XV facts with explicit presence and provenance", () => {
    const invitationConfig = config();
    invitationConfig.event = {
      ...invitationConfig.event,
      type: "xv",
      protagonists: "Valentina",
      date: "2027-05-15",
      time: "19:00",
      location: "Salón Jardín",
    };
    invitationConfig.location = {
      ...invitationConfig.location,
      name: "Salón Jardín",
      address: "Calle 1",
    };

    const facts = resolveRuntimeFacts({
      answers: {
        type: "xv",
        xvDisplayName: "Valentina",
        xvDate: "2027-05-15",
        xvHosts: "Familias Ruiz y Londoño",
        hasReligiousCeremony: "yes",
        ceremonyVenue: "Parroquia San José",
        ceremonyAddress: "Carrera 2",
        ceremonyTime: "17:00",
        ceremonyMapsUrl: "https://maps.google.com/ceremonia",
        receptionVenue: "Salón Jardín",
        receptionAddress: "Calle 1",
        receptionTime: "19:00",
        receptionMapsUrl: "https://maps.google.com/recepcion",
        xvTextMode: "have_text",
        xvWelcome: "Acompáñame a celebrar",
        xvTextAdjustment: "exact",
        xvDressCode: "formal",
        xvDressCodeNotes: "Vestido largo",
        xvHasReservedColors: "yes",
        xvReservedColors: "white",
        xvReservedColorsOther: "lila",
        xvGifts: "cash_envelopes",
        xvGiftDetails: "Lluvia de sobres",
        xvRsvpPhone: "+57 300 123 4567",
        xvRsvpDeadline: "2027-05-01",
        xvWantsMusic: true,
        xvMusicInfo: "https://example.com/private-song",
      },
      config: invitationConfig,
      identity: { name: "XV de Valentina", slug: "internal-event" },
      capabilities: ["dress_code", "gifts", "whatsappRsvp", "music"],
    });

    expect(facts.event).toEqual({
      name: { value: "XV de Valentina", source: "event.name" },
      slug: { value: "internal-event", source: "event.slug" },
      type: { value: "xv", source: "form_answers.type" },
    });
    expect(facts.protagonists).toEqual({
      presence: "present",
      value: "Valentina",
      sources: ["form_answers.xvDisplayName", "invitation_config.event.protagonists"],
    });
    expect(facts.hosts).toMatchObject({ presence: "present", value: "Familias Ruiz y Londoño" });
    expect(facts.approvedMessage).toMatchObject({ presence: "present", value: "Acompáñame a celebrar" });
    expect(facts.moments).toMatchObject({
      presence: "present",
      value: [
        { kind: "ceremony", date: "2027-05-15", time: "17:00", venue: { name: "Parroquia San José", address: "Carrera 2" } },
        { kind: "reception", date: "2027-05-15", time: "19:00", venue: { name: "Salón Jardín", address: "Calle 1" } },
      ],
    });
    expect(facts.dressCode).toMatchObject({ presence: "present", value: { code: "formal", notes: "Vestido largo" } });
    expect(facts.reservedColors).toMatchObject({ presence: "present", value: { tokens: ["white"], other: "lila" } });
    expect(facts.gifts).toMatchObject({ presence: "present", value: { mode: "cash_envelopes", details: "Lluvia de sobres" } });
    expect(facts.rsvpCandidate).toMatchObject({ presence: "present", value: { channel: "whatsapp", contact: "+57 300 123 4567", deadline: "2027-05-01" } });
    expect(facts.mapsCandidates).toMatchObject({
      presence: "present",
      value: [
        { moment: "ceremony", url: "https://maps.google.com/ceremonia" },
        { moment: "reception", url: "https://maps.google.com/recepcion" },
      ],
    });
    expect(facts.music).toMatchObject({ presence: "present", value: { requested: true, eligible: true } });
    expect(JSON.stringify(facts)).not.toContain("private-song");
  });

  it("omits branch and capability-hidden facts instead of trusting stale answers", () => {
    const facts = resolveRuntimeFacts({
      answers: {
        type: "xv",
        xvDisplayName: "Ana",
        xvDate: "2027-06-12",
        hasReligiousCeremony: "no",
        ceremonyVenue: "Stale chapel",
        ceremonyAddress: "Stale address",
        ceremonyTime: "16:00",
        ceremonyMapsUrl: "https://maps.google.com/stale",
        receptionVenue: "Casa Lago",
        receptionAddress: "Calle 2",
        receptionTime: "19:00",
        xvDressCode: "formal",
        xvGifts: "cash_envelopes",
        xvRsvpPhone: "+57 300 000 0000",
        xvWantsMusic: true,
        xvMusicInfo: "A song",
      },
      config: config(),
      identity: { name: "XV de Ana", slug: "ana" },
      capabilities: [],
    });

    expect(facts.moments).toMatchObject({ presence: "present", value: [{ kind: "reception" }] });
    expect(facts.mapsCandidates).toEqual({ presence: "absent", reason: "not-provided" });
    expect(facts).not.toHaveProperty("dressCode");
    expect(facts).not.toHaveProperty("gifts");
    expect(facts).not.toHaveProperty("rsvpCandidate");
    expect(facts).not.toHaveProperty("music");
  });

  it("treats the valid undecided gift option as pending information", () => {
    const facts = resolveRuntimeFacts({
      answers: {
        type: "xv",
        xvGifts: "undecided",
        xvGiftDetails: "A stale detail must not become a gift instruction",
      },
      config: config(),
      identity: { name: "XV de Ana", slug: "ana" },
      capabilities: ["gifts"],
    });

    expect(facts.gifts).toEqual({ presence: "absent", reason: "not-provided" });
  });

  it("prefers the active RSVP contact over legacy and falls back only when active is absent", () => {
    const base = {
      type: "xv",
      xvDisplayName: "Ana",
      xvRsvpPhone: "+57 300 111 1111",
      xvRsvpContact: "+57 300 222 2222",
    };
    const input = {
      config: config(),
      identity: { name: "XV de Ana", slug: "ana" },
      capabilities: ["whatsappRsvp"],
    };

    expect(resolveRuntimeFacts({ ...input, answers: base }).rsvpCandidate).toMatchObject({
      presence: "present",
      value: { contact: "+57 300 111 1111" },
      sources: ["form_answers.xvRsvpPhone"],
    });
    expect(resolveRuntimeFacts({ ...input, answers: { ...base, xvRsvpPhone: "" } }).rsvpCandidate).toMatchObject({
      presence: "present",
      value: { contact: "+57 300 222 2222" },
      sources: ["form_answers.xvRsvpContact"],
    });
  });

  it("fails closed for markup, invalid candidates, and unapproved copy", () => {
    const facts = resolveRuntimeFacts({
      answers: {
        type: "xv",
        xvDisplayName: "<b>Ana</b>",
        xvHosts: "<script>alert(1)</script>",
        xvDate: "2027-06-12",
        hasReligiousCeremony: "yes",
        ceremonyVenue: "<b>Capilla</b>",
        ceremonyAddress: "Calle 1",
        ceremonyTime: "16:00",
        ceremonyMapsUrl: "javascript:alert(1)",
        receptionVenue: "Casa Lago",
        receptionAddress: "Calle 2",
        receptionTime: "19:00",
        receptionMapsUrl: "http://maps.google.com/insecure",
        xvTextMode: "have_text",
        xvWelcome: "Texto por ajustar",
        xvTextAdjustment: "novi_adjusts",
        xvRsvpPhone: "<b>300</b>",
      },
      config: config(),
      identity: { name: "XV de Ana", slug: "ana" },
      capabilities: ["whatsappRsvp"],
    });

    expect(facts.protagonists).toEqual({ presence: "absent", reason: "invalid" });
    expect(facts.hosts).toEqual({ presence: "absent", reason: "invalid" });
    expect(facts.approvedMessage).toEqual({ presence: "absent", reason: "not-approved" });
    expect(facts.moments).toMatchObject({ presence: "present", value: [{ kind: "reception" }] });
    expect(facts.mapsCandidates).toEqual({ presence: "absent", reason: "invalid" });
    expect(facts.rsvpCandidate).toEqual({ presence: "absent", reason: "invalid" });
  });

  it("is deterministic for the same normalized input", () => {
    const input = {
      answers: { type: "xv", xvDisplayName: "  Ana  ", xvHosts: " Familia " },
      config: config(),
      identity: { name: "XV de Ana", slug: "ana" },
      capabilities: ["gifts", "gifts", "unknown"],
    };

    const normalized = resolveRuntimeFacts({
      ...input,
      answers: { xvHosts: "Familia", xvDisplayName: "Ana", type: "xv" },
      capabilities: ["gifts"],
    });
    expect(resolveRuntimeFacts(input)).toEqual(normalized);
    expect(fingerprintRuntimeSource(resolveRuntimeFacts(input))).toBe(
      fingerprintRuntimeSource(normalized),
    );
  });
});
