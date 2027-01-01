import { describe, expect, it, vi } from "vitest";
import { resolveRuntimeFacts } from "./runtimeFacts";
import { fingerprintRuntimeSource } from "./sourceFingerprint";

vi.mock("server-only", () => ({}));

describe("resolveRuntimeFacts", () => {
  it("projects reachable XV facts with explicit presence and provenance", () => {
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
      identity: { name: "XV de Valentina", slug: "internal-event", type: "xv" },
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
      sources: ["form_answers.xvDisplayName"],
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
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
      capabilities: [],
    });

    expect(facts.moments).toMatchObject({ presence: "present", value: [{ kind: "reception" }] });
    expect(facts.mapsCandidates).toEqual({ presence: "absent", reason: "not-provided" });
    expect(facts).not.toHaveProperty("dressCode");
    expect(facts).not.toHaveProperty("gifts");
    expect(facts).not.toHaveProperty("rsvpCandidate");
    expect(facts).not.toHaveProperty("music");
  });

  it.each([
    ["one color", "white", ["white"]],
    ["two colors", "white|gold", ["white", "gold"]],
    ["every color, in the order chosen", "blue|red|black|pink|gold|white", ["blue", "red", "black", "pink", "gold", "white"]],
    ["a repeated color once", "pink|pink|black", ["pink", "black"]],
    ["the known colors beside an unknown one", "white|<b>lila</b>|gold", ["white", "gold"]],
  ])("keeps %s from the reserved colors answer", (_name, xvReservedColors, tokens) => {
    const facts = resolveRuntimeFacts({
      answers: { type: "xv", xvHasReservedColors: "yes", xvReservedColors },
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
      capabilities: [],
    });

    expect(facts.reservedColors).toEqual({
      presence: "present",
      value: { tokens },
      sources: ["form_answers.xvHasReservedColors", "form_answers.xvReservedColors"],
    });
  });

  it.each([
    ["nothing chosen", undefined, "not-provided"],
    ["every color unmarked", "", "invalid"],
    ["only unknown values", "lila|<b>oro</b>", "invalid"],
  ])("omits the reserved colors with %s", (_name, xvReservedColors, reason) => {
    const facts = resolveRuntimeFacts({
      answers: { type: "xv", xvHasReservedColors: "yes", ...(xvReservedColors === undefined ? {} : { xvReservedColors }) },
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
      capabilities: [],
    });

    expect(facts.reservedColors).toEqual({ presence: "absent", reason });
  });

  it("treats the valid undecided gift option as pending information", () => {
    const facts = resolveRuntimeFacts({
      answers: {
        type: "xv",
        xvGifts: "undecided",
        xvGiftDetails: "A stale detail must not become a gift instruction",
      },
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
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
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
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
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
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
      identity: { name: "XV de Ana", slug: "ana", type: "xv" },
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

describe("wedding facts", () => {
  const answers = {
    type: "boda", coupleNames: "Laura y Andrés", date: "2027-06-19", hosts: "Marta y Juan", message: "Los esperamos",
    ceremonyType: "civil", ceremonyVenue: "Notaría 10", ceremonyAddress: "Calle 1", ceremonyTime: "15:00", ceremonyMapsUrl: "https://maps.app.goo.gl/Uno",
    time: "17:00", location: "Hacienda", address: "Km 4", mapsUrl: "https://maps.app.goo.gl/Dos",
    coupleStory: "Nos conocimos en la universidad", children: "adults_only", musicInfo: "Una canción",
    dressCode: "formal", dressCodeNotes: "Corbata", hasReservedColors: "yes", reservedColors: "white|gold", reservedColorsOther: "lila",
    gifts: "external_registry", giftRegistryUrl: "https://tienda.example/lista/1", giftDetails: "Gracias",
    rsvpPhone: "+57 300 123 4567", rsvpDeadline: "2027-06-01", additionalInfo: "Hay parqueadero",
  };
  const identity = { name: "Boda de Laura y Andrés", slug: "laura-y-andres", type: "boda" };
  const resolve = (extra: Record<string, string | boolean> = {}, capabilities = ["hosts", "dress_code", "gifts", "whatsappRsvp", "music"]) =>
    resolveRuntimeFacts({ answers: { ...answers, ...extra }, identity, capabilities });

  it("keeps ceremony and reception apart, each one with its map", () => {
    const facts = resolve();
    expect(facts.moments).toMatchObject({ value: [
      { kind: "ceremony", time: "15:00", venue: { name: "Notaría 10", address: "Calle 1" } },
      { kind: "reception", time: "17:00", venue: { name: "Hacienda", address: "Km 4" } },
    ] });
    expect(facts.mapsCandidates).toMatchObject({ value: [{ moment: "ceremony", url: "https://maps.app.goo.gl/Uno" }, { moment: "reception", url: "https://maps.app.goo.gl/Dos" }] });
    const receptionOnly = resolve({ ceremonyType: "none" });
    expect(receptionOnly.moments).toMatchObject({ value: [{ kind: "reception" }] });
    expect(receptionOnly.mapsCandidates).toMatchObject({ value: [{ moment: "reception" }] });
  });

  it("carries the confirmation, the details and what only weddings ask", () => {
    const facts = resolve();
    expect(facts).toMatchObject({
      protagonists: { value: "Laura y Andrés" }, hosts: { value: "Marta y Juan" }, approvedMessage: { value: "Los esperamos" }, guestInstructions: { value: "Hay parqueadero" },
      dressCode: { value: { code: "formal", notes: "Corbata" } },
      reservedColors: { value: { tokens: ["white", "gold"], other: "lila" }, sources: ["form_answers.hasReservedColors", "form_answers.reservedColors", "form_answers.reservedColorsOther"] },
      gifts: { value: { mode: "external_registry", details: "Gracias" } },
      rsvpCandidate: { value: { channel: "whatsapp", contact: "+57 300 123 4567", deadline: "2027-06-01" }, sources: ["form_answers.rsvpPhone", "form_answers.rsvpDeadline"] },
      music: { value: { requested: true, eligible: true } },
      wedding: { value: { ceremony: "civil", story: "Nos conocimos en la universidad", children: "adults_only", giftRegistryUrl: "https://tienda.example/lista/1" } },
    });
  });

  it("carries the figures of their story in the order they chose, each one with its phrase", () => {
    const wedding = (extra: Record<string, string>) => (resolve(extra).wedding as { value: { figures?: unknown }; sources: string[] });
    const chosen = wedding({ storyFigures: "beach|dog|coffee", storyPhrase_beach: "Palomino, donde nos conocimos", storyPhrase_coffee: "  ", storyPhrase_cat: "Ya no está elegido" });
    expect(chosen.value.figures).toEqual([{ id: "beach", text: "Palomino, donde nos conocimos" }, { id: "dog" }, { id: "coffee" }]);
    expect(chosen.sources).toEqual(expect.arrayContaining(["form_answers.storyFigures", "form_answers.storyPhrase_beach"]));
    expect(chosen.sources).not.toContain("form_answers.storyPhrase_cat");
    expect(wedding({ storyFigures: "dragon|dog|dog|cat|coffee|beach" }).value.figures).toEqual([{ id: "dog" }, { id: "cat" }, { id: "coffee" }]);
    expect(wedding({ storyFigures: "" }).value.figures).toBeUndefined();
  });

  it("leaves out what no longer applies", () => {
    expect(resolve({ rsvp: false }).rsvpCandidate).toBeUndefined();
    expect(resolve({}, ["noviRsvp"]).rsvpCandidate).toBeUndefined();
    expect(resolve({ gifts: "cash_envelopes", children: "unspecified" }).wedding).toMatchObject({ value: { ceremony: "civil" } });
    expect(JSON.stringify(resolve({ gifts: "cash_envelopes", children: "unspecified" }).wedding)).not.toMatch(/tienda|children/);
  });
});
