import { describe, expect, it } from "vitest";
import { assetById, assetsByKind } from "./helpers";

const assets = [
  { id: "hero", kind: "hero" as const, src: "/hero.webp", alt: "Retrato" },
  { id: "gallery-1", kind: "gallery" as const, src: "/one.webp", alt: "Foto" },
];

describe("runtime asset helpers", () => {
  it("selects assets without imposing presentation", () => {
    expect(assetById(assets, "hero")?.src).toBe("/hero.webp");
    expect(assetsByKind(assets, "gallery")).toHaveLength(1);
  });
});
