import { describe, expect, it, vi } from "vitest";
import { compileRosa } from "./rosa-ceremonial/v1/compile";
import { rosaFixtureInput } from "./rosa-ceremonial/v1/fixtures";
import { compileXvRomantico } from "./xv-romantico/v1/compile";
import { xvRomanticoFixtureInput } from "./xv-romantico/v1/fixtures";
import { RosaDraftSchema } from "./rosa-ceremonial/v1/schema";
import { XvRomanticoDraftSchema } from "./xv-romantico/v1/schema";
import { InvitationConfigV1DraftSchema } from "../runtime/invitationConfigV1";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
vi.mock("server-only", () => ({}));

describe.each([
  ["Rosa", compileRosa, rosaFixtureInput, RosaDraftSchema],
  ["XV", compileXvRomantico, xvRomanticoFixtureInput, XvRomanticoDraftSchema],
] as const)("%s RSVP contract", (_name, compiler, fixture, schema) => {
  const compile = (grants: string[]) => compiler({ ...fixture(), commercialAccess: resolveCommercialAccess({ projectGrants: grants.map(entitlement => ({ entitlement, source: "manual-grant" as const })) }) } as never);
  it("enables only the paid internal channel without private payload", () => {
    const result = compile(["noviRsvp", "guestManagement"]);
    if (!result.ok) throw new Error("fixture");
    expect(result.data.capabilities.noviRsvp).toEqual({ payload: { version: 1, source: "invitation-token", greeting: true }, fallback: "generic" });
    expect(result.data.capabilities.whatsappRsvp).toBeUndefined();
    expect(schema.safeParse(result.data).success).toBe(true);
    // The ones already published do not say that they greet the guest, and they still open.
    const published = { ...result.data, capabilities: { ...result.data.capabilities, noviRsvp: { payload: { version: 1, source: "invitation-token" }, fallback: "generic" } } };
    expect(schema.safeParse(published).success).toBe(true);
    expect(InvitationConfigV1DraftSchema.safeParse(result.data).success).toBe(false);
    for (const privateField of ["token", "name", "cupos", "status"]) {
      expect(schema.safeParse({ ...result.data, capabilities: { ...result.data.capabilities, noviRsvp: { ...result.data.capabilities.noviRsvp, [privateField]: "private" } } }).success).toBe(false);
    }
  });
  it("preserves WhatsApp and documents without RSVP", () => {
    const whatsapp = compile([]);
    if (!whatsapp.ok) throw new Error("fixture");
    expect(whatsapp.data.capabilities.whatsappRsvp).toBeDefined();
    expect(whatsapp.data.capabilities.noviRsvp).toBeUndefined();
    const access = resolveCommercialAccess({});
    const noService = compiler({ ...fixture(), commercialAccess: { ...access, entitlements: [], behaviorCapabilities: [], onboardingCapabilities: [] } } as never);
    if (!noService.ok) throw new Error("fixture");
    expect(noService.data.capabilities.noviRsvp).toBeUndefined();
    expect(noService.data.capabilities.whatsappRsvp).toBeUndefined();
    const historical = { ...whatsapp.data, capabilities: {} };
    expect(schema.safeParse(historical).success).toBe(true);
  });
  it("requires both existing RPC entitlements and rejects explicit dual channel", () => {
    const partial = compile(["noviRsvp"]);
    if (!partial.ok) throw new Error("fixture");
    expect(partial.data.capabilities.noviRsvp).toBeUndefined();
    expect(compile(["noviRsvp", "guestManagement", "whatsappRsvp"]).ok).toBe(false);
    const result = compile(["noviRsvp", "guestManagement"]);
    if (!result.ok) throw new Error("fixture");
    const whatsapp = compile([]);
    if (!whatsapp.ok) throw new Error("fixture");
    expect(schema.safeParse({ ...result.data, capabilities: { ...result.data.capabilities, whatsappRsvp: whatsapp.data.capabilities.whatsappRsvp } }).success).toBe(false);
  });
});
