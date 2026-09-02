import { describe, expect, it } from "vitest";
import { deriveBriefTitle } from "./derive-title";

describe("deriveBriefTitle", () => {
  it("uses the wedding protagonists when present", () => {
    expect(deriveBriefTitle("boda", { coupleNames: "Ana y Luis" })).toBe("Boda de Ana y Luis");
  });

  it("uses the base protagonist for other event types", () => {
    expect(deriveBriefTitle("xv", { celebrant: "Valentina" })).toBe("XV años de Valentina");
  });

  it("falls back to the event label and keeps the title bounded", () => {
    expect(deriveBriefTitle("otro", {})).toBe("Evento");
    expect(deriveBriefTitle("boda", { coupleNames: "A".repeat(300) })).toHaveLength(200);
  });
});
