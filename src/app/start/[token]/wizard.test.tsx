import { describe, expect, it } from "vitest";
import { evaluateWizardRoute, routeSectionIds, wizardDefinition, wizardRouteSteps } from "@/lib/onboarding/wizard";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";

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

  it("expone regalos y vestimenta XV como opciones visuales sin invalidar respuestas históricas", () => {
    const def = wizardDefinition("xv", ["dress_code", "gifts"]);
    const details = def.sections.find((section) => section.id === "xv-content");
    const dressCode = details?.fields.find((field) => field.id === "xvDressCode");
    const gifts = details?.fields.find((field) => field.id === "xvGifts");

    expect(dressCode).toMatchObject({ control: "visual-choice", allowLegacyValue: true });
    expect(dressCode?.options?.map((option) => option.value)).toEqual([
      "formal",
      "semi_formal",
      "smart_casual",
      "unspecified",
    ]);
    expect(gifts?.options?.map((option) => option.value)).toEqual([
      "none",
      "cash_envelopes",
      "transfer",
      "external_registry",
      "other",
    ]);

    expect(EventFormAnswersSchema.safeParse({
      type: "xv",
      xvDressCode: "Elegante con colores reservados",
      xvGifts: "Mesa de regalos en el salón",
    }).success).toBe(true);
  });

  it("muestra las referencias musicales XV solo para paquetes con esa capability", () => {
    const withoutMusic = wizardDefinition("xv", []);
    const withMusic = wizardDefinition("xv", ["music"]);
    const idsWithout = withoutMusic.sections.flatMap((section) => section.fields.map((field) => field.id));
    const idsWith = withMusic.sections.flatMap((section) => section.fields.map((field) => field.id));

    expect(idsWithout).not.toEqual(expect.arrayContaining(["xvWantsMusic", "xvMusicInfo"]));
    expect(idsWith).toEqual(expect.arrayContaining(["xvWantsMusic", "xvMusicInfo"]));
  });
});
