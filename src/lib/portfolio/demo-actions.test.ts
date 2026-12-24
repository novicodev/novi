import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { availablePortfolioDemos } from "./catalog";

describe("fixed demo action", () => {
  it.each(availablePortfolioDemos.filter(({ requestEnabled }) => requestEnabled !== false))("$slug keeps «Quiero esta» in view", ({ slug, demoKind }) => {
    const page = readFileSync(demoKind === "native" ? `src/app/invitaciones/${slug}/demo/page.tsx` : `demos/${slug}/src/pages/index.astro`, "utf8");
    expect(page).toContain(`/request?design=${slug}`);
    if (demoKind !== "native") expect(page).toContain(">Quiero esta</a>");
  });
});
