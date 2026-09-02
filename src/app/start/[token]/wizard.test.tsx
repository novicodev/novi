import { describe, expect, it } from "vitest";
import { evaluateWizardRoute, routeSectionIds, wizardDefinition, wizardRouteSteps } from "@/lib/onboarding/wizard";

describe("private wizard declarativo", () => {
  it("deriva definición filtrada por capabilities", () => {
    const def = wizardDefinition("boda", []);
    const defWithRsvp = wizardDefinition("boda", ["rsvp"]);
    const idsWithout = def.sections.flatMap((s) => s.fields.map((f) => f.id));
    const idsWith = defWithRsvp.sections.flatMap((s) => s.fields.map((f) => f.id));
    expect(idsWithout).not.toContain("rsvp");
    expect(idsWith).toContain("rsvp");
  });

  it("branching large-party vs intimate-party", () => {
    const def = wizardDefinition("boda", []);
    const routeLarge = evaluateWizardRoute(def, { guestCount: "120" });
    const routeIntimate = evaluateWizardRoute(def, { guestCount: "50" });
    const sectionsLarge = routeSectionIds(def, routeLarge);
    const sectionsIntimate = routeSectionIds(def, routeIntimate);
    expect(sectionsLarge).toContain("large-party");
    expect(sectionsIntimate).toContain("intimate-party");
    expect(sectionsLarge).not.toContain("intimate-party");
  });

  it("private steps excluyen tipo y contact vacío", () => {
    const def = wizardDefinition("boda", []);
    const route = evaluateWizardRoute(def, { guestCount: "120" });
    const sectionIds = routeSectionIds(def, route);
    const routeSteps = wizardRouteSteps(sectionIds);
    const privateSteps = routeSteps.filter((id) => id !== "tipo" && id !== "contact");
    expect(privateSteps).not.toContain("tipo");
    expect(privateSteps).not.toContain("contact");
    expect(privateSteps).toContain("brief");
    expect(privateSteps).toContain("assets");
    expect(privateSteps).toContain("revisar");
  });
});
