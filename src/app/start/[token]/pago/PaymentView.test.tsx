import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: vi.fn() }));
import { paymentNotice, PENDING_BLOCK_MS, type PublicPayment } from "@/lib/payments/publicPayment";
import { PaymentView } from "./PaymentView";

const base: PublicPayment = { eventName: "XV de Valentina", design: null, lines: [{ label: "Invitación base", amount: 79_900 }, { label: "Música", amount: 9_900 }],
  total: 89_800, paid: 0, due: 89_800, paymentType: "full", notice: "none", form: "none" };
const text = (over: Partial<PublicPayment> = {}, terms = true) => renderToStaticMarkup(<PaymentView payment={{ ...base, ...over }} formPath="/start/abc" pay={async () => ({ error: null })} terms={terms} />)
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the client's payment page", () => {
  it("shows the order and one amount to pay", () => {
    const page = text();
    expect(page).toContain("XV de Valentina");
    expect(page).toContain("Música $9.900");
    expect(page).toContain("Total $89.800");
    expect(page).toContain("Pagar $89.800 con Wompi");
  });
  it("tells a deposit from a balance", () => {
    expect(text({ due: 44_900, paymentType: "deposit" })).toContain("Anticipo para empezar $44.900");
    const balance = text({ paid: 44_900, due: 44_900, paymentType: "balance" });
    expect(balance).toContain("Ya pagaste $44.900");
    expect(balance).toContain("Saldo por pagar $44.900");
  });
  it("offers no second payment while one is being confirmed or reviewed, or when nothing is owed", () => {
    for (const over of [{ notice: "checking" }, { notice: "review" }, { due: 0, paid: 89_800 }] as Partial<PublicPayment>[]) expect(text(over)).not.toContain("con Wompi");
    expect(text({ notice: "checking" })).toContain("No pagues otra vez");
    expect(text({ due: 0, paid: 89_800 })).toContain("Pago recibido");
  });
  it("lets the client try again after a declined or silent payment", () => {
    expect(text({ notice: "declined" })).toMatch(/no se aprobó.*Pagar \$89\.800 con Wompi/);
    expect(text({ notice: "slow" })).toMatch(/Revisa en tu banco.*Pagar \$89\.800 con Wompi/);
  });
  it("leads to the form once the agreed amount is paid, also while a balance remains", () => {
    expect(text({ due: 0, paid: 89_800, form: "open" })).toMatch(/Pago recibido.*Llenar el formulario/);
    expect(text({ due: 44_900, paid: 44_900, paymentType: "balance", form: "open" })).toMatch(/Recibimos tu anticipo.*Llenar el formulario.*Pagar \$44\.900/);
    for (const form of ["none", "completed", "sent"] as const) expect(text({ due: 0, paid: 89_800, form })).not.toContain("Llenar el formulario");
  });
  it("asks for the terms, and takes no payment while they are unpublished", () => {
    expect(text()).toMatch(/te devolvemos todo tu dinero.*acepto las condiciones de venta/);
    expect(text({ due: 44_900, paid: 44_900, paymentType: "balance", form: "sent" })).not.toContain("te arrepientes");
    expect(text({}, false)).not.toMatch(/con Wompi|condiciones de venta/);
    expect(text({}, false)).toContain("no está disponible por ahora");
    expect(text({ due: 0, paid: 89_800, form: "open" }, false)).toContain("Llenar el formulario");
  });
  it("shows an agreed discount as a subtraction", () => {
    expect(text({ lines: [...base.lines, { label: "Descuento acordado", amount: -9_800 }], total: 80_000, due: 80_000 })).toContain("Descuento acordado -$9.800");
  });
});

it("chooses the notice from the last payment", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const at = (status: Parameters<typeof paymentNotice>[0] extends infer A ? NonNullable<A> extends { status: infer S } ? S : never : never, ago = 0) =>
    paymentNotice({ status, createdAt: new Date(now - ago).toISOString() }, now);
  expect(paymentNotice(null, now)).toBe("none");
  expect([at("created"), at("approved"), at("pending"), at("pending", PENDING_BLOCK_MS), at("declined"), at("error"), at("review")])
    .toEqual(["none", "none", "checking", "slow", "declined", "declined", "review"]);
});
