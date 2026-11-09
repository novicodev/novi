import { describe, expect, it } from "vitest";
import { nextCommercialStep, requestCommercialReason, type CommercialStepInput } from "./nextCommercialStep";

const base: CommercialStepInput = {
  order: { id: "order", customer_id: "client", total: 100000, deposit_amount: 50000,
    confirmed_addons: [], status: "draft", currency: "COP", onboarding_payment_exception_reason: null },
  orderId: "order", customerId: "client", linkedRequests: [{ status: "converted" }],
  accessStatus: null, ready: false, paidAmount: 20000,
};
const evaluate = (patch: Partial<CommercialStepInput> = {}) => nextCommercialStep({ ...base, ...patch });
const withOrder = (patch: Partial<NonNullable<CommercialStepInput["order"]>>) => ({ ...base.order!, ...patch });

describe("commercial next steps", () => {
  it("recommends confirmation only for qualified unlinked requests, and review for broken conversions", () => {
    expect(requestCommercialReason({ status: "qualified", project_id: null })).toBe("Pedido pendiente de confirmar");
    for (const status of ["new", "contacted", "qualified", "converted"]) {
      expect(requestCommercialReason({ status, project_id: "project" })).toBeNull();
    }
    expect(requestCommercialReason({ status: "converted", project_id: null })).toContain("Por confirmar");
  });

  it.each([
    [null, 20000, "80.000"], [50000, 20000, "30.000"], [35000, 20000, "15.000"],
  ])("uses deposit %s or the legacy total, minus confirmed payments", (deposit, paidAmount, missing) => {
    expect(evaluate({ order: withOrder({ deposit_amount: deposit }), paidAmount })).toMatchObject({
      destination: "pagos", ctaLabel: "Ver Pagos", reason: expect.stringContaining(missing),
    });
  });

  it.each([50000, 100000, 120000])("does not ask for the total balance after the threshold is covered (%s)", (paidAmount) => {
    expect(evaluate({ paidAmount, ready: true })?.reason).toBe("Formulario pendiente de habilitar");
  });

  it("accepts a known zero total without fabricating a payment", () => {
    expect(evaluate({ order: withOrder({ total: 0, deposit_amount: 0 }), paidAmount: 0, ready: true })?.destination).toBe("activacion");
  });

  it.each(["active", "completed", "revoked"])("never recommends reissuing %s access", (accessStatus) => {
    expect(evaluate({ accessStatus, ready: true, paidAmount: 0 })).toBeNull();
    expect(evaluate({ accessStatus })?.destination).toBe("pagos");
  });

  it("preserves a ready preexisting access with unknown historical scope", () => {
    expect(evaluate({ accessStatus: "completed", ready: true, order: withOrder({ total: null, confirmed_addons: null }) })).toBeNull();
  });

  it("does not present a valid exception as money received", () => {
    expect(evaluate({ ready: true, paidAmount: 0, order: withOrder({ onboarding_payment_exception_reason: "Audited exception" }) })?.reason).toBe("Formulario pendiente de habilitar");
  });

  it.each<Partial<CommercialStepInput>>([
    { order: null }, { orderId: "other" }, { customerId: "other" },
    { order: withOrder({ total: null }) }, { order: withOrder({ confirmed_addons: null }) },
    { order: withOrder({ total: "NaN" }) }, { order: withOrder({ deposit_amount: 200000 }) },
    { order: withOrder({ status: "cancelled" }), ready: true },
    { order: withOrder({ currency: "USD" }) }, { linkedRequests: [] },
    { linkedRequests: [{ status: "qualified" }] }, { ready: null }, { paidAmount: null },
    { paidAmount: 50000 }, { accessStatus: "unknown", ready: true },
    { readError: "acceso no disponible", ready: true },
    { order: withOrder({ onboarding_payment_exception_reason: "Exception" }) },
  ])("routes incomplete, inconsistent or unavailable evidence to review: %j", (patch) => {
    expect(evaluate(patch)?.reason).toContain("Por confirmar");
  });
});
