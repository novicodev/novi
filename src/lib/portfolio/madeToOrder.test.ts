import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { portfolioFamilies } from "./catalog";
import { madeToOrderDesigns } from "./madeToOrder";

describe("made-to-order designs", () => {
  it("never reuse a catalog number and ship their cover", () => {
    for (const design of madeToOrderDesigns) {
      expect(portfolioFamilies.map(({ number }) => number)).not.toContain(design.number);
      expect(existsSync(resolve(process.cwd(), "public", design.thumbnail.slice(1)))).toBe(true);
    }
  });
});
