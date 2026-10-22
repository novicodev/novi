import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { compileXvRomantico } from "./compile";
import { xvRomanticoFixtureInput } from "./fixtures";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";

describe("XV romántico canonical compilation", () => {
  it("produces two different invitations with the exact same release and optional transport", () => {
    const a = compileXvRomantico(xvRomanticoFixtureInput());
    const b = compileXvRomantico(xvRomanticoFixtureInput(true));
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.data.release).toEqual(b.data.release);
    expect(a.data.content.transport?.meetingPoint.name).toBe("Plaza de las Acacias");
    expect(b.data.content.transport).toBeUndefined();
    expect(a.data.content.hero.protagonist).not.toBe(b.data.content.hero.protagonist);
    expect(a.data.assets[0].assetId).not.toBe(b.data.assets[0].assetId);
    expect(b.data.content.details).toEqual({});
  });
  it("fails closed for incomplete transport, cross-project media and unsupported addons", () => {
    const input = xvRomanticoFixtureInput();
    expect(compileXvRomantico({ ...input, correctedAnswers: { ...input.correctedAnswers, transportDepartureTime: "" } }).ok).toBe(false);
    expect(compileXvRomantico({ ...input, assets: [{ ...input.assets[0], projectId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }] }).ok).toBe(false);
    const access = resolveCommercialAccess({ projectGrants: [{ entitlement: "music", source: "addon" }] });
    expect(compileXvRomantico({ ...input, commercialAccess: access }).ok).toBe(false);
  });
});
