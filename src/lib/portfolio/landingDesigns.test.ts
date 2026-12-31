import { statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { landingArt, landingDesigns } from "./landingDesigns";

describe("designs of the home page", () => {
  it("shows five designs that can be ordered and have a demo, with a wedding beside the first", () => {
    expect(landingDesigns).toHaveLength(5);
    expect(landingDesigns.every(({ readiness, demoRoute }) => readiness === "ready" && demoRoute)).toBe(true);
    expect([landingDesigns[1], landingDesigns.at(-1)].some((design) => design?.catalogEventType === "boda")).toBe(true);
  });

  it("never puts the two designs with the same sample photo side by side", () => {
    const at = (slug: string) => landingDesigns.findIndex((design) => design.slug === slug);
    const distance = Math.abs(at("hilo-azul") - at("vitral"));
    expect(Math.min(distance, landingDesigns.length - distance)).toBeGreaterThan(1);
  });

  it.each(landingDesigns)("$slug has its cover and a light clip", (design) => {
    const { image, video } = landingArt(design);
    expect(statSync(`public${image}`).size).toBeLessThan(200_000);
    expect(statSync(`public${video}`).size).toBeLessThan(400_000);
  });
});
