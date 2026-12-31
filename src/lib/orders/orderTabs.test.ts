import { describe, expect, it, vi } from "vitest";
import { ORDER_TABS, ORDER_TAB_LOADS, orderTabHref, parseOrderTab } from "./orderTabs";
import { loadOrderTabData, type OrderTabLoaders } from "./orderTabData";

describe("order page tabs (#375)", () => {
  it("shows exactly Resumen, Datos y fotos, Diseño, Pagos e Invitados in that order", () => {
    expect(ORDER_TABS.map((tab) => tab.label)).toEqual(["Resumen", "Datos y fotos", "Diseño", "Pagos", "Invitados"]);
  });

  it.each(ORDER_TABS.map((tab) => tab.id))("opens ?tab=%s directly", (id) => {
    expect(parseOrderTab(id)).toBe(id);
  });

  it.each([undefined, "", "tareas", "archivos", "contenido", "PAGOS", ["pagos", "datos"]])("opens Resumen for an unknown value %j", (raw) => {
    expect(parseOrderTab(raw as never)).toBe("resumen");
  });

  it("builds tab links that keep an optional anchor after the query", () => {
    expect(orderTabHref("p1", "pagos")).toBe("/admin/projects/p1?tab=pagos");
    expect(orderTabHref("p1", "datos", "activacion")).toBe("/admin/projects/p1?tab=datos#activacion");
  });

  it("never plans payment history for Resumen", () => {
    expect(ORDER_TAB_LOADS.resumen).not.toContain("paymentHistory");
    expect(ORDER_TAB_LOADS.pagos).toContain("paymentHistory");
  });
});

function fakeLoaders(): OrderTabLoaders {
  const ok = <T,>(data: T) => vi.fn(async () => ({ success: true as const, data }));
  return {
    activation: ok({ ready: true }) as never,
    onboarding: ok(null) as never,
    clientInformation: ok(null) as never,
    assets: ok([]) as never,
    correction: vi.fn(async () => null) as never,
    organizer: ok(null) as never,
    agreedTotal: ok({ total: 100 }) as never,
    paymentSummary: ok({ paidAmount: 0 }) as never,
    paymentHistory: ok([]) as never,
    wompi: ok(null) as never,
    guests: ok({ rows: [], counts: { pending: 0, confirmed: 0, declined: 0, total: 0 } }) as never,
  };
}

describe("loadOrderTabData", () => {
  it("opening Resumen reads neither payment history, assets nor the correction surface", async () => {
    const loaders = fakeLoaders();
    const data = await loadOrderTabData("resumen", { projectId: "p1", eventId: "e1" }, loaders);
    expect(loaders.paymentHistory).not.toHaveBeenCalled();
    expect(loaders.assets).not.toHaveBeenCalled();
    expect(loaders.correction).not.toHaveBeenCalled();
    expect(loaders.clientInformation).not.toHaveBeenCalled();
    expect(loaders.organizer).not.toHaveBeenCalled();
    expect(loaders.paymentSummary).toHaveBeenCalledWith("p1");
    expect(data.paymentHistory).toBeUndefined();
    expect(data.agreedTotal).toEqual({ success: true, data: { total: 100 } });
  });

  it("only the Pagos tab reads payment history", async () => {
    for (const tab of ORDER_TABS.map((t) => t.id)) {
      const loaders = fakeLoaders();
      await loadOrderTabData(tab, { projectId: "p1", eventId: "e1" }, loaders);
      expect(loaders.paymentHistory).toHaveBeenCalledTimes(tab === "pagos" ? 1 : 0);
    }
  });

  it("Datos y fotos loads the correction surface for the project's event", async () => {
    const loaders = fakeLoaders();
    await loadOrderTabData("datos", { projectId: "p1", eventId: "e1" }, loaders);
    expect(loaders.correction).toHaveBeenCalledWith("p1");
    expect(loaders.paymentSummary).not.toHaveBeenCalled();
    expect(loaders.clientInformation).toHaveBeenCalledWith("p1");
    expect(loaders.assets).toHaveBeenCalledWith("p1");
  });

  it("skips the correction surface when the project has no event", async () => {
    const loaders = fakeLoaders();
    const data = await loadOrderTabData("datos", { projectId: "p1", eventId: null }, loaders);
    expect(loaders.correction).not.toHaveBeenCalled();
    expect(data.correction).toBeNull();
  });
});

describe("Invitados tab data (#376)", () => {
  it("loads the guest list of the project's event only on Invitados", async () => {
    for (const tab of ORDER_TABS.map((t) => t.id)) {
      const loaders = fakeLoaders();
      await loadOrderTabData(tab, { projectId: "p1", eventId: "e1" }, loaders);
      if (tab === "invitados") expect(loaders.guests).toHaveBeenCalledWith("e1");
      else expect(loaders.guests).not.toHaveBeenCalled();
    }
  });

  it("skips the guest list when the project has no event", async () => {
    const loaders = fakeLoaders();
    const data = await loadOrderTabData("invitados", { projectId: "p1", eventId: null }, loaders);
    expect(loaders.guests).not.toHaveBeenCalled();
    expect(data.guests).toBeNull();
    expect(loaders.organizer).toHaveBeenCalledWith("p1");
  });
});
