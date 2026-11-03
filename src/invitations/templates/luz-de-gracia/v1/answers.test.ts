import { describe, expect, it, vi } from "vitest";
import { luzFactsFromAnswers } from "./answers";
import { compileLuz } from "./compile";
import { luzDeGraciaFixtureInput } from "./fixtures";
import { LuzDraftSchema } from "./schema";

describe("First Communion answer projection", () => {
  it.each(["ceremony", "reception", "both"])("compiles %s with its real event identity", (selection) => {
    const facts = luzFactsFromAnswers({ celebrant: "Ana", celebrationMoments: selection,
      ceremonyDate: "2030-06-01", ceremonyTime: "10:00", ceremonyVenue: "Iglesia", ceremonyAddress: "Centro",
      receptionDate: "2030-06-01", receptionTime: "12:00", receptionVenue: "Salón", receptionAddress: "Norte" });
    const result = compileLuz({ ...luzDeGraciaFixtureInput(), facts });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.publicFacts.event.type).toBe("first-communion");
    expect(LuzDraftSchema.safeParse({ ...result.data, publicFacts: { ...result.data.publicFacts, event: { ...result.data.publicFacts.event, type: "other" } } }).success).toBe(true);
  });
  it("rejects incomplete final facts", () => {
    expect(() => luzFactsFromAnswers({ celebrationMoments: "ceremony" })).toThrow();
  });
});

vi.mock("server-only", () => ({}));
