import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/actions/payment-links", () => ({ checkWompiTransaction: vi.fn(), issuePaymentLink: vi.fn(), markGatewayPaymentRefunded: vi.fn() }));
import type { WompiPanel } from "@/lib/payments/types";
import { WompiSection } from "./WompiSection";

const base: WompiPanel = { test: false, version: 0, url: null, payable: true, due: 79_900, attempts: [], legalReady: true };
const html = (over: Partial<WompiPanel> | null, error: string | null = null) =>
  renderToStaticMarkup(<WompiSection projectId="p" panel={over && { ...base, ...over }} error={error} />);

it("is invisible while Wompi is off", () => {
  expect(html(null)).toBe("");
});
it("offers to create the link, and then to copy, send or replace it", () => {
  expect(html({})).toContain("Crear enlace de pago");
  const ready = html({ version: 1, url: "https://novi.test/start/abc/pago" });
  for (const text of ["Copiar enlace de pago", "Enviar por WhatsApp", "Generar enlace nuevo", "¿Falta un pago"]) expect(ready).toContain(text);
  expect(ready).not.toContain("Crear enlace de pago");
});
it("does not offer a link before the order is confirmed or when nothing is owed", () => {
  expect(html({ payable: false })).toMatch(/disabled=""[^>]*>Crear enlace de pago/);
  expect(html({ due: 0 })).toMatch(/disabled=""[^>]*>Crear enlace de pago/);
});
it("says when the money is fictitious, and when an amount does not match", () => {
  expect(html({ test: true })).toContain("Modo de prueba");
  expect(html({ version: 1, attempts: [{ id: "a", amount: 79_900, paymentType: "full", status: "review", transactionId: "1-2", reportedAmount: 100, createdAt: "2026-12-30T12:00:00Z" }] }))
    .toMatch(/Por revisar|No cuenta como pagado/);
  expect(html(null, "No pudimos leer el cobro con Wompi.")).toContain("role=\"alert\"");
});
it("warns while the legal details are incomplete", () => {
  expect(html({})).not.toContain("datos legales");
  expect(html({ legalReady: false })).toContain("faltan tus datos legales");
});
