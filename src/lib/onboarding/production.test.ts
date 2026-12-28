import { describe, expect, it } from "vitest";
import { buildCorrectedEventState } from "./correction";
import { productionDefinition, productionSteps, validateProductionAnswers } from "./production";

describe("catalog production onboarding", () => {
  it("splits the XV capture into short steps without creative choices", () => {
    const definition = productionDefinition("xv", []);
    expect(productionSteps("xv", definition)).toEqual(["xv-essentials", "xv-celebration", "xv-content", "xv-guests", "assets", "revisar"]);
    expect(productionSteps("first-communion", productionDefinition("first-communion", []))).toEqual(["xv-essentials", "xv-celebration", "xv-content", "revisar"]);
    expect(definition.sections.map((section) => section.label)).toEqual(["Datos", "Celebración", "Mensaje", "Invitados"]);
    expect(definition.sections.flatMap((section) => section.fields).some((field) => /palette|font|world|variant/.test(field.id))).toBe(false);
  });
  it("requires event facts, not a creative brief, and checks conditional ceremony", () => {
    const answers = { type: "xv", xvDisplayName: "Ana", xvDate: "2026-12-12", hasReligiousCeremony: "no", receptionVenue: "Salón", receptionAddress: "Calle 1", receptionTime: "18:00" };
    expect(validateProductionAnswers("xv", [], answers)).toEqual([]);
    expect(validateProductionAnswers("xv", [], { ...answers, hasReligiousCeremony: "yes" }).map((issue) => issue.path)).toContain("ceremonyVenue");
  });
  it("only requests addon inputs for effective capabilities", () => {
    const fields = (caps: string[]) => productionDefinition("xv", caps).sections.flatMap((section) => section.fields.map((field) => field.id));
    expect(fields([])).not.toContain("xvMusicInfo");
    expect(fields(["music", "noviRsvp"])).toContain("xvMusicInfo");
    expect(fields([])).not.toContain("xvRsvpDeadline");
    expect(fields(["noviRsvp"])).toContain("xvRsvpDeadline");
  });
  it("puts every grouped question in its own step", () => {
    for (const section of productionDefinition("xv", ["dress_code", "gifts", "whatsappRsvp"], "xv-romantico").sections) {
      const ids = section.fields.map((field) => field.id);
      for (const group of section.groups ?? []) expect(ids).toEqual(expect.arrayContaining([...group.fieldIds]));
    }
  });
  it("asks for a phone that WhatsApp can open and a link that the invitation can show", () => {
    const answers = { type: "xv", xvDisplayName: "Ana", xvDate: "2026-12-12", hasReligiousCeremony: "no", receptionVenue: "Salón", receptionAddress: "Calle 1", receptionTime: "18:00", xvRsvpPhone: "300 123 4567" };
    const paths = (extra: Record<string, string>) => validateProductionAnswers("xv", ["whatsappRsvp"], { ...answers, ...extra }).map((issue) => issue.path);
    expect(paths({ receptionMapsUrl: "https://maps.app.goo.gl/AbC123" })).toEqual([]);
    expect(paths({ xvRsvpPhone: "123 4567" })).toEqual(["xvRsvpPhone"]);
    expect(paths({ receptionMapsUrl: "https://waze.com/ul/abc" })).toEqual(["receptionMapsUrl"]);
  });
});

describe("wedding production onboarding", () => {
  const caps = ["hosts", "dress_code", "gifts", "whatsappRsvp"];
  const answers = { type: "boda", coupleNames: "Laura y Andrés", date: "2027-06-19", ceremonyType: "none", location: "Hacienda", address: "Km 4", time: "17:00", rsvpPhone: "300 123 4567" };
  const paths = (extra: Record<string, string | boolean> = {}, capabilities = caps) => validateProductionAnswers("boda", capabilities, { ...answers, ...extra }).map((issue) => issue.path);
  const fields = (capabilities: string[]) => productionDefinition("boda", capabilities).sections.flatMap((section) => section.fields);

  it("has the same six steps as XV, in words of a wedding", () => {
    const definition = productionDefinition("boda", caps);
    expect(productionSteps("boda", definition)).toEqual(["xv-essentials", "xv-celebration", "xv-content", "xv-guests", "assets", "revisar"]);
    expect(definition.sections.map((section) => section.label)).toEqual(["Datos", "Celebración", "Mensaje", "Invitados"]);
    expect(JSON.stringify(definition)).not.toMatch(/quinceañera|XV años/);
    for (const section of definition.sections) {
      const ids = section.fields.map((field) => field.id);
      for (const group of section.groups ?? []) expect(ids).toEqual(expect.arrayContaining([...group.fieldIds]));
    }
  });
  it("asks for the place of the ceremony only when there is one", () => {
    expect(paths()).toEqual([]);
    for (const ceremonyType of ["religious", "civil"]) expect(paths({ ceremonyType })).toEqual(["ceremonyVenue", "ceremonyAddress", "ceremonyTime"]);
    expect(validateProductionAnswers("boda", caps, { type: "boda" }).map((issue) => issue.path)).toEqual(["coupleNames", "date", "ceremonyType", "location", "address", "time", "rsvpPhone"]);
  });
  it("checks the links and the phone that the invitation will open", () => {
    expect(paths({ mapsUrl: "https://maps.app.goo.gl/AbC123" })).toEqual([]);
    expect(paths({ mapsUrl: "https://waze.com/ul/abc" })).toEqual(["mapsUrl"]);
    expect(paths({ rsvpPhone: "123 4567" })).toEqual(["rsvpPhone"]);
    expect(paths({ gifts: "external_registry" })).toEqual(["giftRegistryUrl"]);
    expect(paths({ gifts: "external_registry", giftRegistryUrl: "https://tienda.example/lista/1" })).toEqual([]);
    expect(paths({ gifts: "cash_envelopes" })).toEqual([]);
  });
  it("follows the services that were bought", () => {
    const ids = (capabilities: string[]) => fields(capabilities).map((field) => field.id);
    expect(ids(caps)).not.toContain("musicInfo");
    expect(ids([...caps, "music"])).toContain("musicInfo");
    expect(ids(["noviRsvp"])).toContain("rsvpDeadline");
    expect(ids(["noviRsvp"])).not.toContain("rsvpPhone");
  });
  it("lets the team correct every answer of the form", () => {
    const full = { ...answers, ceremonyType: "religious", ceremonyVenue: "Capilla", ceremonyAddress: "Calle 1", ceremonyTime: "15:00", ceremonyMapsUrl: "https://maps.app.goo.gl/AbC123", mapsUrl: "https://maps.app.goo.gl/AbC123", hosts: "Marta y Juan", message: "Los esperamos", coupleStory: "Nos conocimos en la U", musicInfo: "Una canción", dressCode: "formal", dressCodeNotes: "Corbata", hasReservedColors: "yes", reservedColors: "white|gold", reservedColorsOther: "Lila", children: "adults_only", gifts: "external_registry", giftRegistryUrl: "https://tienda.example/lista/1", giftDetails: "Gracias", rsvpDeadline: "2027-06-01", additionalInfo: "Hay parqueadero" };
    const capabilities = [...caps, "music"];
    const asked = fields(capabilities).map((field) => field.id);
    expect(Object.keys(full).filter((id) => id !== "type").sort()).toEqual([...asked].sort());
    const state = buildCorrectedEventState({ eventType: "boda", templateKey: null, answers: full, eventIdentity: { name: "Boda", slug: "boda" }, capabilities });
    expect(state.form_answers).toEqual(full);
    expect(state).toMatchObject({ date: "2027-06-19", time: "17:00", location: "Hacienda" });
  });
});
