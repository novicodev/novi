import { describe, expect, it } from "vitest";
import { evaluateXvReadiness } from "./xvReadiness";

const brief = {
  title: "Dirección creativa XV",
  summary: "Inspirada en su vestido azul y una celebración luminosa.",
  creativeApproach: "novi_proposes",
  sensations: ["alegre", "elegante"],
};

describe("evaluateXvReadiness", () => {
  it("allows a first design while keeping unknown production facts pending", () => {
    const result = evaluateXvReadiness({ answers: { xvDisplayName: "Sofía" }, brief });
    expect(result.readyForDesign).toBe(true);
    expect(result.readyForPublication).toBe(false);
    expect(result.productionPending.map((entry) => entry.code)).toContain("xvDate");
    expect(result.capabilityBlockers.ceremony.map((entry) => entry.code)).toContain("ceremony_decision");
  });

  it("separates RSVP, Maps and ceremony blockers", () => {
    const result = evaluateXvReadiness({
      capabilities: ["rsvp"],
      answers: {
        xvDisplayName: "Sofía",
        xvDate: "2027-05-15",
        hasReligiousCeremony: "yes",
        receptionVenue: "Salón Jardín",
        receptionAddress: "Calle 1",
        receptionTime: "19:00",
        xvRsvp: true,
      },
      brief,
    });
    expect(result.capabilityBlockers.ceremony).toHaveLength(3);
    expect(result.capabilityBlockers.maps.map((entry) => entry.code)).toEqual(["ceremony_maps", "reception_maps"]);
    expect(result.capabilityBlockers.rsvp.map((entry) => entry.code)).toEqual(["rsvp_phone", "rsvp_deadline"]);
  });

  it("accepts the unified XV WhatsApp answer", () => {
    const result = evaluateXvReadiness({
      capabilities: ["rsvp"],
      answers: {
        xvDisplayName: "Sofía",
        xvDate: "2027-05-15",
        hasReligiousCeremony: "no",
        receptionVenue: "Salón Jardín",
        receptionAddress: "Calle 1",
        receptionTime: "19:00",
        receptionMapsUrl: "https://maps.google.com/example",
        xvRsvp: true,
        xvRsvpPhone: "+57 300 123 4567",
        xvRsvpDeadline: "2027-05-01",
      },
      brief,
    });
    expect(result.capabilityBlockers.rsvp).toEqual([]);
  });

  it("only treats the visible name and creative direction as design blockers", () => {
    const result = evaluateXvReadiness({ answers: {}, brief: null });
    expect(result.designBlockers.map((entry) => entry.code)).toEqual(["display_name", "creative_direction"]);
  });
});
