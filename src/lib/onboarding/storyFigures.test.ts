import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { summarizeAnswers } from "./answer-summary";
import { buildCorrectedEventState } from "./correction";
import { visibleFields } from "./graph";
import { productionDefinition, validateProductionAnswers } from "./production";
import { asksForStoryFigures, phrasesInOrder, STORY_FIGURES, STORY_PHRASE_LENGTH, storyPhraseId } from "./storyFigures";

const answers = { type: "boda", coupleNames: "Elena y Tomás", date: "2027-11-13", ceremonyType: "none", location: "Casa Alhelí", address: "Carrera de muestra 18", time: "18:30" };
const fields = (design?: string) => productionDefinition("boda", [], design).sections.flatMap((section) => section.fields);
const asked = (extra: Record<string, string>) => visibleFields(fields("azahar"), { ...answers, ...extra }).filter(asksForStoryFigures).map(({ id }) => id);
const issues = (extra: Record<string, string>) => validateProductionAnswers("boda", [], { ...answers, ...extra }, "azahar").map(({ path }) => path);

describe("the figures of their story", () => {
  it("are asked only by the designs that carve them, right after the story", () => {
    expect(fields().some(asksForStoryFigures)).toBe(false);
    expect(fields("olivo").some(asksForStoryFigures)).toBe(false);
    const ids = fields("azahar").map(({ id }) => id);
    expect(ids[ids.indexOf("coupleStory") + 1]).toBe("storyFigures");
  });
  it("ask for a phrase only for each one chosen", () => {
    expect(asked({})).toEqual(["storyFigures"]);
    expect(asked({ storyFigures: "dog" })).toEqual(["storyFigures", "storyPhrase_dog"]);
    expect(asked({ storyFigures: "beach|dog" }).sort()).toEqual(["storyFigures", "storyPhrase_beach", "storyPhrase_dog"]);
  });
  it("ask for the phrases in the order they were chosen, without moving anything else", () => {
    const told = { ...answers, storyFigures: "beach|dog|coffee" }, before = visibleFields(fields("azahar"), told).map(({ id }) => id), after = phrasesInOrder(visibleFields(fields("azahar"), told), told).map(({ id }) => id);
    expect(after.filter((id) => id.startsWith("storyPhrase_"))).toEqual(["storyPhrase_beach", "storyPhrase_dog", "storyPhrase_coffee"]);
    expect(after.map((id) => id.replace(/^storyPhrase_.*/, "·"))).toEqual(before.map((id) => id.replace(/^storyPhrase_.*/, "·")));
  });
  it("are optional, up to three and without repeating", () => {
    expect(issues({})).toEqual([]);
    expect(issues({ storyFigures: "" })).toEqual([]);
    expect(issues({ storyFigures: "beach|dog|coffee", storyPhrase_dog: "Luna, que llegó antes que los muebles" })).toEqual([]);
    for (const storyFigures of ["beach|dog|coffee|cat", "dog|dog", "dragon"]) expect(issues({ storyFigures })).toEqual(["storyFigures"]);
    expect(issues({ storyFigures: "dog", storyPhrase_dog: "a".repeat(STORY_PHRASE_LENGTH + 1) })).toEqual(["storyPhrase_dog"]);
  });
  it("stay in the order when it is corrected, and only in the designs that carve them", () => {
    const told = { ...answers, storyFigures: "beach|dog", storyPhrase_dog: "Luna" };
    const kept = (catalogDesignId: string) => buildCorrectedEventState({ eventType: "boda", templateKey: null, answers: told, eventIdentity: { name: "Boda", slug: "boda" }, capabilities: [], catalogDesignId }).form_answers;
    expect(kept("azahar")).toMatchObject({ storyFigures: "beach|dog", storyPhrase_dog: "Luna" });
    expect(kept("olivo")).not.toHaveProperty("storyFigures");
  });
  it("are read by their name in the summary of the order", () => {
    const rows = summarizeAnswers("boda", { ...answers, storyFigures: "beach|dog" }, [], "azahar").flatMap((section) => section.rows);
    expect(rows.find(({ id }) => id === "storyFigures")?.value).toBe("Playa, Perro");
  });
  it("have a drawing for the form and another for the wall, and an example that fits", () => {
    for (const { id, example } of STORY_FIGURES) {
      for (const file of [`formulario/${id}`, `figure-${id}`]) expect(existsSync(join(process.cwd(), "public/invitation-releases/azahar/v1", `${file}.webp`)), file).toBe(true);
      expect(example.length, storyPhraseId(id)).toBeLessThanOrEqual(STORY_PHRASE_LENGTH);
    }
  });
});
