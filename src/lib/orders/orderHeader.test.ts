import { describe, expect, it } from "vitest";
import { ORDER_PROGRESS_STEPS, formatEventHeadline, nextOrderAction, orderProgressIndex } from "./orderHeader";

const projectId = "11111111-1111-4111-8111-111111111111";
const base = { projectId, publicPath: "/ana-y-luis" };

describe("ORDER_PROGRESS_STEPS", () => {
  it("lists the five visible steps in order, without Cancelado", () => {
    expect(ORDER_PROGRESS_STEPS.map((step) => step.label)).toEqual([
      "Pendiente de pago",
      "Recopilando datos",
      "En diseño",
      "En revisión",
      "Publicada",
    ]);
  });

  it("places each status on the bar and leaves Cancelado and unknown off it", () => {
    expect(orderProgressIndex("pending_payment")).toBe(0);
    expect(orderProgressIndex("in_review")).toBe(3);
    expect(orderProgressIndex("published")).toBe(4);
    expect(orderProgressIndex("cancelled")).toBe(-1);
    expect(orderProgressIndex(null)).toBe(-1);
  });
});

describe("nextOrderAction", () => {
  it.each([
    ["pending_payment", "Registrar pago", `/admin/projects/${projectId}?tab=pagos`],
    ["collecting_data", "Copiar link del formulario", `/admin/projects/${projectId}?tab=datos#formulario-privado`],
    ["in_design", "Abrir diseño", `/admin/projects/${projectId}?tab=diseno#produccion`],
    ["in_review", "Publicar", `/admin/projects/${projectId}?tab=diseno#produccion`],
  ] as const)("offers one action for %s", (status, label, href) => {
    expect(nextOrderAction(status, base)).toEqual({ label, href, external: false });
  });

  it("opens the public invitation once published", () => {
    expect(nextOrderAction("published", base)).toEqual({ label: "Ver invitación", href: "/ana-y-luis", external: true });
  });

  it("asks to enable the form once the payment to start is covered", () => {
    expect(nextOrderAction("pending_payment", { ...base, readyToActivate: true })).toEqual({
      label: "Habilitar formulario", href: `/admin/projects/${projectId}?tab=datos#formulario-privado`, external: false,
    });
  });

  it("sends a published order with newer data back to Diseño", () => {
    expect(nextOrderAction("published", { ...base, hasUnpublishedChanges: true })).toEqual({
      label: "Revisar y publicar cambios", href: `/admin/projects/${projectId}?tab=diseno#produccion`, external: false,
    });
  });

  it("offers nothing for a cancelled order or an underivable status", () => {
    expect(nextOrderAction("cancelled", base)).toBeNull();
    expect(nextOrderAction(null, base)).toBeNull();
  });
});

describe("formatEventHeadline", () => {
  it("joins the event type label and the calendar date without shifting the day", () => {
    expect(formatEventHeadline("boda", "2027-02-14")).toBe("Boda · 14 feb 2027");
    expect(formatEventHeadline("xv", "2027-01-01")).toBe("15 años · 1 ene 2027");
  });

  it("degrades to what is known", () => {
    expect(formatEventHeadline("cumpleanos", null)).toBe("Cumpleaños · Fecha por confirmar");
    expect(formatEventHeadline(null, "2027-03-05")).toBe("Evento · 5 mar 2027");
    expect(formatEventHeadline("event", "no-date")).toBe("Evento · Fecha por confirmar");
  });
});
