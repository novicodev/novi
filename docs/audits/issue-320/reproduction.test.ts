import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { ServiceRequestSchema } from "@/lib/validation/service-request";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { buildOrderSnapshot } from "@/lib/commercial/order";
import { readConfiguration } from "@/lib/commercial/configuration";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { resolveProductionRecipe } from "@/invitations/runtime/productionSettings";
import { compileXvRomantico } from "@/invitations/templates/xv-romantico/v1/compile";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import { compileRosa } from "@/invitations/templates/rosa-ceremonial/v1/compile";
import { rosaFixtureInput } from "@/invitations/templates/rosa-ceremonial/v1/fixtures";

// Diagnostic assertions describe current defects, not desired regression behavior.
// No database, network, customer data or production credentials are used.
const contact = {
  contactName: "Persona sintética", contactChannel: "email", contactValue: "audit@example.test",
  eventType: "xv", consent: true, idempotencyKey: "synthetic-audit-320",
};
const access = resolveCommercialAccess({ projectGrants: [{ entitlement: "music", source: "addon" }] });

describe("#320 diagnostic evidence on the audited revision", () => {
  it("COM-01: quotes and confirms music that XV refuses to execute", () => {
    expect(buildRequestQuote("xv-romantico", "jardin-floral", ["music"]).total).toBe(69800);
    expect(buildOrderSnapshot({ eventName: "Evento sintético", catalogDesignId: "xv-romantico", confirmedAddonIds: ["music"] }).agreedTotal).toBe(69800);
    const result = compileXvRomantico({ ...xvRomanticoFixtureInput(), commercialAccess: access });
    expect(result).toMatchObject({ ok: false, errors: [{ code: "UNSUPPORTED_LAYOUT_CAPABILITY" }] });
  });
  it("COM-01: Rosa compiles while omitting contracted music", () => {
    const result = compileRosa({ ...rosaFixtureInput(), commercialAccess: access });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Synthetic fixture failed");
    expect(result.data.capabilities).not.toHaveProperty("music");
  });
  it("COM-02: an available request and order can have no production recipe", () => {
    expect(readConfiguration("jardin-encantado", {})).not.toBeNull();
    expect(buildOrderSnapshot({ eventName: "Evento sintético", catalogDesignId: "jardin-encantado", confirmedAddonIds: [] }).agreedTotal).toBe(59900);
    expect(resolveProductionRecipe("jardin-encantado", null)).toEqual({ status: "pending" });
  });
  it("COM-03: route blocks Luz while server schema, quote and order accept it", () => {
    expect(readConfiguration("luz-de-gracia", {})).toBeNull();
    const reviewedQuote = buildRequestQuote("luz-de-gracia", "arco-eucaristico", []);
    expect(ServiceRequestSchema.safeParse({ ...contact, familySlug: "luz-de-gracia", variantSlug: "arco-eucaristico", reviewedQuote }).success).toBe(true);
    expect(buildOrderSnapshot({ eventName: "Evento sintético", catalogDesignId: "luz-de-gracia", confirmedAddonIds: [] }).design.id).toBe("luz-de-gracia");
  });
  it("COM-03: schema accepts a wedding on an XV-only design", () => {
    expect(ServiceRequestSchema.safeParse({ ...contact, eventType: "boda", familySlug: "xv-romantico", variantSlug: "jardin-floral", reviewedQuote: buildRequestQuote("xv-romantico", "jardin-floral", []) }).success).toBe(true);
  });
});
