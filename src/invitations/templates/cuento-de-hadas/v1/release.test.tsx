import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { deliverySelectionError } from "@/lib/commercial/delivery";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { compileCuentoDeHadas } from "./compile";
import { cuentoDeHadasFixtureInput } from "./fixtures";
import { castleArtwork, cuentoDeHadasManifest } from "./manifest";

describe("Cuento de hadas release", () => {
  it("is sold with the variant it produces and its own illustration", () => {
    expect(getPortfolioFamily("cuento-de-hadas")?.primaryVariant).toBe(cuentoDeHadasManifest.variant);
    expect(deliverySelectionError("cuento-de-hadas", "castillo", [], { destination: "novi", release: cuentoDeHadasManifest.release })).toBeNull();
    expect(existsSync(join(process.cwd(), "public", castleArtwork.src))).toBe(true);
  });
  it("compiles the shared XV answers, transport included", () => {
    const compiled = compileCuentoDeHadas(cuentoDeHadasFixtureInput());
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    expect(compiled.data.design).toMatchObject({ variant: "castillo", artwork: "castillo-v1", sequence: "compact" });
    expect(compiled.data.content.transport?.meetingPoint.name).toBe("Plaza de las Acacias");
  });
  it("rejects add-ons it does not show and another template's settings", () => {
    const input = cuentoDeHadasFixtureInput();
    const commercialAccess = resolveCommercialAccess({ projectGrants: [{ entitlement: "music", source: "addon" }] });
    expect(compileCuentoDeHadas({ ...input, commercialAccess }).ok).toBe(false);
    expect(compileCuentoDeHadas({ ...input, settings: { ...input.settings, variant: "jardin-floral" as never } }).ok).toBe(false);
  });
});
