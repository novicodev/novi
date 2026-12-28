import { describe, expect, it } from "vitest";
import {
  answersToEventColumns,
  answersToInvitationConfig,
  legacyToAnswers,
  normalizeAnswers,
} from "./transforms";
import { baseEventFormDefinition, getEventFormDefinition } from "./registry";
import type { AnswersTree } from "./types";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * R4 — Pure Answer Transforms (event-onboarding delta, design D5).
 *
 * RED→GREEN contract (tasks 1.6/1.7): `answersToEventColumns` derives the
 * structured A columns; `answersToInvitationConfig(answers, defaultConfig)`
 * derives the render projection (C) with `updateSection` semantics — the ONLY
 * writer of C. Both MUST be pure/hermetic (byte-identical on re-run). Empty
 * answers MUST resolve to the template default. `legacyToAnswers` maps the
 * legacy draft event shape into the same canonical tree.
 */

const basicDefault: InvitationConfig = {
  event: { name: "", slug: "", type: "event", date: null, time: null, location: null, description: null, protagonists: null },
  hero: { title: "", subtitle: null, image: null },
  countdown: { enabled: true, targetDate: null, title: null },
  gallery: [],
  location: { name: null, address: null, mapsUrl: null, description: null },
  rsvp: { enabled: true, text: null, whatsappNumber: null },
  theme: { primaryColor: "#a8763e" },
  config_version: 1,
};

const fullAnswers: AnswersTree = {
  type: "boda",
  celebrant: "Ana y Luis",
  date: "2030-06-15",
  time: "19:30",
  location: "Salón Central",
  address: "Av. Siempre Viva 742",
  guestCount: "120",
  additionalInfo: "Fiesta en el jardín",
  coupleNames: "Ana y Luis",
  ceremonyInfo: "Ceremonia al atardecer",
  hosts: "Familia Pérez",
  message: "Los esperamos con alegría",
  welcome: "Bienvenidos a nuestra boda",
  celebrationInfo: "Mesa de dulces",
  dressCode: "Elegante",
  gifts: "Mesa de regalos en el salón",
  rsvp: true,
};

describe("normalizeAnswers", () => {
  it("trims strings, drops empty answers and keeps booleans verbatim", () => {
    expect(
      normalizeAnswers({
        type: "boda",
        celebrant: "  Ana y Luis  ",
        date: "",
        guestCount: " 50 ",
        rsvp: false,
      }),
    ).toEqual({ type: "boda", celebrant: "Ana y Luis", guestCount: "50", rsvp: false });
  });

  it("returns an empty tree for all-empty input (default '{}' parity)", () => {
    expect(normalizeAnswers({ celebrant: "", date: "", time: "", location: "" })).toEqual({});
  });
});

describe("answersToEventColumns", () => {
  it("maps the answers tree to the structured A columns", () => {
    expect(answersToEventColumns(fullAnswers)).toEqual({
      type: "boda",
      celebrant: "Ana y Luis",
      date: "2030-06-15",
      time: "19:30",
      location: "Salón Central",
    });
  });

  it("defaults missing fields to null and absent type to null (no fabrication)", () => {
    expect(answersToEventColumns({})).toEqual({
      type: null,
      celebrant: null,
      date: null,
      time: null,
      location: null,
    });
  });

  it("uses XV reception and display-name facts for the structured columns", () => {
    expect(answersToEventColumns({
      type: "xv",
      xvDisplayName: "Valentina",
      xvDate: "2031-05-16",
      receptionTime: "18:00",
      receptionVenue: "Casa del Lago",
    })).toEqual({
      type: "xv",
      celebrant: "Valentina",
      date: "2031-05-16",
      time: "18:00",
      location: "Casa del Lago",
    });
  });

  it("is hermetic: same tree twice → byte-identical output", () => {
    const first = JSON.stringify(answersToEventColumns(fullAnswers));
    const second = JSON.stringify(answersToEventColumns(fullAnswers));
    expect(first).toBe(second);
  });
});

describe("answersToInvitationConfig", () => {
  it("projects answers into the config with updateSection semantics", () => {
    const config = answersToInvitationConfig(fullAnswers, basicDefault);

    expect(config.event).toMatchObject({
      type: "boda",
      protagonists: "Ana y Luis",
      date: "2030-06-15",
      time: "19:30",
      location: "Salón Central",
      description: "Ceremonia al atardecer",
    });
    expect(config.location).toMatchObject({ address: "Av. Siempre Viva 742" });
    expect(config.intro).toEqual({ story: "Los esperamos con alegría" });
    expect(config.hero).toMatchObject({ subtitle: "Bienvenidos a nuestra boda" });
    expect(config.rsvp).toMatchObject({ enabled: true });
  });

  it("keeps the template default when the answer is absent (merge, not overwrite)", () => {
    const config = answersToInvitationConfig({ type: "xv" }, basicDefault);
    expect(config.event).toMatchObject({ type: "xv", date: null, protagonists: null });
    expect(config.hero.title).toBe(""); // untouched template default
    expect(config.rsvp.enabled).toBe(true); // default kept — absent toggle
  });

  it("projects XV reception and content without borrowing generic fields", () => {
    const config = answersToInvitationConfig({
      type: "xv",
      xvDisplayName: "Valentina",
      xvDate: "2031-05-16",
      receptionTime: "18:00",
      receptionVenue: "Casa del Lago",
      receptionAddress: "Calle 10 #20-30",
      receptionMapsUrl: "https://maps.google.com/example",
      xvWelcome: "Acompáñame a celebrar",
      xvDedication: "Con cariño, Valentina",
      xvGuestInfo: "Llega con tiempo",
      xvRsvp: false,
    }, basicDefault);

    expect(config.event).toMatchObject({ protagonists: "Valentina", date: "2031-05-16", time: "18:00", location: "Casa del Lago", description: "Llega con tiempo" });
    expect(config.location).toMatchObject({ address: "Calle 10 #20-30", mapsUrl: "https://maps.google.com/example" });
    expect(config.hero).toMatchObject({ subtitle: "Acompáñame a celebrar" });
    expect(config.intro).toEqual({ story: "Con cariño, Valentina" });
    expect(config.rsvp).toMatchObject({ enabled: false });
  });

  it("projects the unified XV WhatsApp identifier without projecting editorial references", () => {
    const config = answersToInvitationConfig({
      type: "xv",
      xvRsvp: true,
      xvRsvpPhone: "+57 300 123 4567",
      xvMusicInfo: "Perfect · Ed Sheeran",
    }, basicDefault);

    expect(config.rsvp).toMatchObject({ enabled: true, whatsappNumber: "+57 300 123 4567" });
    expect(config.musicUrl).toBeUndefined();
  });

  it("does not project answers outside the resolved route", () => {
    const config = answersToInvitationConfig(
      { type: "otro", message: "stale branch" },
      basicDefault,
      ["type"],
    );
    expect(config.intro).toBeUndefined();
  });

  it("empty answers resolve to the template default (byte-identical default)", () => {
    const config = answersToInvitationConfig({}, basicDefault);
    expect(config).toEqual(basicDefault);
  });

  it("coupleNames wins over celebrant for event.protagonists (boda precedence)", () => {
    const config = answersToInvitationConfig(
      { type: "boda", celebrant: "Solo celebrante", coupleNames: "Ana y Luis" },
      basicDefault,
    );
    expect(config.event.protagonists).toBe("Ana y Luis");
  });

  it("ceremonyInfo wins over celebrationInfo/additionalInfo for event.description", () => {
    const config = answersToInvitationConfig(
      {
        type: "boda",
        additionalInfo: "Info genérica",
        celebrationInfo: "Detalles de celebración",
        ceremonyInfo: "Ceremonia específica",
      },
      basicDefault,
    );
    expect(config.event.description).toBe("Ceremonia específica");

    const noCeremony = answersToInvitationConfig(
      { type: "otro", additionalInfo: "Info genérica", celebrationInfo: "Detalles de celebración" },
      basicDefault,
    );
    expect(noCeremony.event.description).toBe("Detalles de celebración");
  });

  it("is hermetic: same tree + default twice → byte-identical output", () => {
    const first = JSON.stringify(answersToInvitationConfig(fullAnswers, basicDefault));
    const second = JSON.stringify(answersToInvitationConfig(fullAnswers, basicDefault));
    expect(first).toBe(second);
  });
});

describe("wedding confirmation", () => {
  const project = (answers: AnswersTree, capabilities: string[]) => answersToInvitationConfig({ type: "boda", coupleNames: "Ana y Luis", ...answers }, basicDefault, undefined, capabilities).rsvp;

  it("opens WhatsApp with the number of the couple", () => {
    expect(project({ rsvpPhone: "+57 300 123 4567", rsvpDeadline: "2030-06-01" }, ["whatsappRsvp"]))
      .toMatchObject({ enabled: true, channel: "whatsapp", whatsappNumber: "+57 300 123 4567", deadline: "2030-06-01" });
  });
  it("uses the guest list when it was bought and respects a confirmation turned off by hand", () => {
    expect(project({}, ["noviRsvp"])).toMatchObject({ enabled: true, channel: "novi", whatsappNumber: "" });
    expect(project({ rsvp: false, rsvpPhone: "+57 300 123 4567" }, ["whatsappRsvp"])).toMatchObject({ enabled: false });
  });
});

describe("legacyToAnswers", () => {
  it("maps the legacy draft event shape into the canonical answers tree", () => {
    expect(
      legacyToAnswers({
        type: "boda",
        celebrant: "Ana y Luis",
        date: "2030-06-15",
        time: "19:30",
        location: "Salón Central",
      }),
    ).toEqual({
      type: "boda",
      celebrant: "Ana y Luis",
      date: "2030-06-15",
      time: "19:30",
      location: "Salón Central",
    });
  });

  it("drops empty optional legacy fields (default '{}' parity)", () => {
    expect(legacyToAnswers({ type: "otro", celebrant: "", date: "", time: "", location: "" })).toEqual({
      type: "otro",
    });
  });
});

describe("registry ↔ transform invariant (design D5 ownership)", () => {
  it("every field with a mapsTo in the registry is projected by the transform", () => {
    const merged = getEventFormDefinition("boda");
    const samples: Record<string, string | boolean> = {
      type: "boda",
      celebrant: "X",
      date: "2030-06-15",
      time: "19:30",
      location: "X",
      address: "X",
      additionalInfo: "X",
      coupleNames: "X",
      ceremonyInfo: "X",
      message: "X",
      welcome: "X",
      celebrationInfo: "X",
      rsvp: true,
      mapsUrl: "https://maps.app.goo.gl/AbC123",
      rsvpPhone: "+57 300 123 4567",
      rsvpDeadline: "2030-06-01",
    };
    const config = answersToInvitationConfig(samples, basicDefault) as Record<string, unknown>;
    for (const section of merged.sections) {
      for (const field of section.fields) {
        if (!field.mapsTo) continue; // B-canonical only (guestCount, hosts, dressCode, gifts)
        const [sec, key] = field.mapsTo.split(".");
        const sectionValue = config[sec] as Record<string, unknown> | undefined;
        expect(
          sectionValue?.[key],
          `field ${field.id} mapsTo ${field.mapsTo} but transform did not project it`,
        ).toBeDefined();
      }
    }
  });

  it("mapsTo targets are stable dot paths into the config (no root scalars in WU-1)", () => {
    const merged = getEventFormDefinition("boda");
    for (const section of merged.sections) {
      for (const field of section.fields) {
        if (field.mapsTo) expect(field.mapsTo).toMatch(/^[a-zA-Z]+\.[a-zA-Z]+$/);
      }
    }
  });

  it("base definition fields keep one canonical home each (no duplicate winners)", () => {
    const ids = baseEventFormDefinition.sections.flatMap((s) => s.fields.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
