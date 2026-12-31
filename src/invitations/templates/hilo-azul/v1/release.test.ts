import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileHiloAzul } from "./compile";
import { hiloAzulFixtureInput } from "./fixtures";

describe("Hilo azul release", () => {
  it("compiles the shared XV answers, transport included", () => {
    const compiled = compileHiloAzul(hiloAzulFixtureInput());
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    expect(compiled.data.design).toMatchObject({ variant: "bordado", artwork: "bordado-v1", sequence: "compact" });
    expect(compiled.data.content.transport?.meetingPoint.name).toBe("Plaza de las Acacias");
  });
  it("rejects add-ons it does not show and another template's settings", () => {
    const input = hiloAzulFixtureInput();
    expect(compileHiloAzul({ ...input, commercialAccess: resolveCommercialAccess({ projectGrants: [{ entitlement: "envelopeMotion", source: "addon" }] }) }).ok).toBe(false);
    expect(compileHiloAzul({ ...input, settings: { ...input.settings, variant: "castillo" as never } }).ok).toBe(false);
  });
  it("ships its fonts with their licenses", () => {
    const css = readFileSync(join(__dirname, "Invitation.module.css"), "utf8"), fonts = [...css.matchAll(/url\("([^"]+)\.woff2"\)/g)].map((match) => join(process.cwd(), "public", match[1]));
    expect(fonts).toHaveLength(4);
    for (const font of fonts) expect([existsSync(`${font}.woff2`), existsSync(`${font}-OFL.txt`)]).toEqual([true, true]);
  });
});
