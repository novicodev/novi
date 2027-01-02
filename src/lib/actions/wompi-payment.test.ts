import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { rpc, update, client } = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), client: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: client }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); } }));
import { startWompiPayment } from "./wompi-payment";

let counter = 0;
const start = (accepted = true) => {
  const form = new FormData();
  if (accepted) form.set("terms", "on");
  return startWompiPayment(String(counter++).padStart(43, "a"), { error: null }, form);
};
beforeEach(() => {
  for (const [name, value] of Object.entries({ WOMPI_ENABLED: "true", VERCEL_ENV: "", NEXT_PUBLIC_SITE_URL: "https://novi.test", WOMPI_PUBLIC_KEY: "pub_test_a", WOMPI_PRIVATE_KEY: "prv_test_b",
    WOMPI_INTEGRITY_SECRET: "test_integrity_c", WOMPI_EVENTS_SECRET: "test_events_d", NOVI_LEGAL_NAME: "Vendedora Ficticia", NOVI_LEGAL_NIT: "900123456-8", NOVI_LEGAL_ADDRESS: "Calle Inventada 1 # 2-3",
    NOVI_LEGAL_CITY: "Bogotá", NOVI_LEGAL_IVA: "no", NOVI_LEGAL_EFFECTIVE_DATE: "2027-01-31", NEXT_PUBLIC_WHATSAPP_NUMBER: "573001234567" })) vi.stubEnv(name, value);
  rpc.mockImplementation(async (_name: string, input: { p_reference: string }) => ({ data: { reference: input.p_reference, amount: 79_900 }, error: null }));
  update.mockResolvedValue({ data: [{ id: "a" }], error: null });
  client.mockReturnValue({ rpc, from: () => ({ update: (values: unknown) => ({ eq: (_column: string, reference: string) => ({ select: () => update(values, reference) }) }) }) });
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("records the accepted version before sending the client to pay", async () => {
  await expect(start()).rejects.toThrow("REDIRECT https://checkout.wompi.co/p/");
  expect(update).toHaveBeenCalledWith({ terms_version: "1:2027-01-31" }, rpc.mock.calls[0][1].p_reference);
});
it("starts nothing without the acceptance or without published terms", async () => {
  expect(await start(false)).toEqual({ error: "Acepta las condiciones de venta para continuar." });
  vi.stubEnv("NOVI_LEGAL_NIT", "900123456-7");
  expect((await start()).error).toContain("no está disponible por ahora");
  expect(client).not.toHaveBeenCalled();
});
it("does not send anyone to pay when the acceptance was not recorded", async () => {
  update.mockResolvedValueOnce({ data: [], error: null });
  expect((await start()).error).toContain("Inténtalo de nuevo");
  update.mockResolvedValueOnce({ data: null, error: { message: "column terms_version does not exist" } });
  expect((await start()).error).toContain("Inténtalo de nuevo");
});
