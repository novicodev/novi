import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { capi } = vi.hoisted(() => ({ capi: vi.fn() }));
vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiPurchase: capi }));
import { newPaymentReference, wompiCheckoutUrl } from "./checkout";
import { fetchWompiTransaction, paymentMethodOf } from "./client";
import { wompiConfig, type WompiConfig } from "./config";
import { integritySignature, verifyEventSignature, type WompiEvent } from "./signature";
import { syncWompiTransaction } from "./sync";

const keys = (mode: "test" | "prod") => ({
  WOMPI_ENABLED: "true", NEXT_PUBLIC_SITE_URL: "https://novi.test/", WOMPI_PUBLIC_KEY: `pub_${mode}_a`, WOMPI_PRIVATE_KEY: `prv_${mode}_b`,
  WOMPI_INTEGRITY_SECRET: `${mode}_integrity_c`, WOMPI_EVENTS_SECRET: `${mode}_events_d`,
});
const config = { environment: "sandbox", publicKey: "pub_test_a", privateKey: "prv_test_b", integritySecret: "test_integrity_c",
  eventsSecret: "test_events_d", apiUrl: "https://sandbox.wompi.co/v1", siteUrl: "https://novi.test" } satisfies WompiConfig;
const PROJECT = "11111111-1111-4111-8111-111111111111";
const transaction = { id: "1292-1602113476-10985", reference: "novi-abc", status: "APPROVED", amount_in_cents: 7_990_000, currency: "COP", payment_method_type: "PSE" };
const replies = (body: unknown, status = 200) => vi.fn(async () => Response.json(body, { status })) as unknown as typeof fetch;

afterEach(() => { vi.clearAllMocks(); vi.restoreAllMocks(); });

describe("Wompi configuration", () => {
  it("is off by default and unless it is switched on with exactly true", () => {
    expect(wompiConfig({})).toBeNull();
    expect(wompiConfig({ ...keys("test"), WOMPI_ENABLED: "1" })).toBeNull();
    expect(wompiConfig(keys("test"))).toEqual(config);
  });
  it("refuses test keys in production, real keys outside it, and any mix, without printing them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(wompiConfig({ ...keys("test"), VERCEL_ENV: "production" })).toBeNull();
    expect(wompiConfig(keys("prod"))).toBeNull();
    expect(wompiConfig({ ...keys("prod"), VERCEL_ENV: "preview" })).toBeNull();
    for (const name of ["WOMPI_PUBLIC_KEY", "WOMPI_PRIVATE_KEY", "WOMPI_INTEGRITY_SECRET", "WOMPI_EVENTS_SECRET"] as const) {
      expect(wompiConfig({ ...keys("prod"), VERCEL_ENV: "production", [name]: keys("test")[name] })).toBeNull();
      expect(wompiConfig({ ...keys("test"), [name]: "" })).toBeNull();
    }
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/(pub|prv)_|_integrity_|_events_/);
    expect(wompiConfig({ ...keys("prod"), VERCEL_ENV: "production" })).toMatchObject({ environment: "production", apiUrl: "https://production.wompi.co/v1" });
  });
  it("lets only a loopback server stand in for Wompi, and never in production", () => {
    expect(wompiConfig({ ...keys("test"), WOMPI_API_URL: "http://127.0.0.1:4010/v1" })?.apiUrl).toBe("http://127.0.0.1:4010/v1");
    expect(wompiConfig({ ...keys("test"), WOMPI_API_URL: "https://attacker.test/v1" })?.apiUrl).toBe("https://sandbox.wompi.co/v1");
    expect(wompiConfig({ ...keys("prod"), VERCEL_ENV: "production", WOMPI_API_URL: "http://127.0.0.1:4010" })?.apiUrl).toBe("https://production.wompi.co/v1");
  });
});

describe("Wompi signatures", () => {
  it("matches the integrity example in Wompi's documentation", () => {
    expect(integritySignature({ reference: "sk8-438k4-xmxm392-sn2m", amountInCents: 2_490_000, currency: "COP" }, "prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6"))
      .toBe("37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5");
  });
  const signed = (over: Partial<WompiEvent["signature"]> = {}): WompiEvent => {
    const event = { event: "transaction.updated", data: { transaction: { id: "1234-1", status: "APPROVED", amount_in_cents: 4_490_000 } }, timestamp: 1_530_291_411,
      signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum: "" } };
    event.signature.checksum = createHash("sha256").update("1234-1APPROVED44900001530291411secret").digest("hex");
    return { ...event, signature: { ...event.signature, ...over } };
  };
  it("accepts a well-signed notice in either letter case", () => {
    expect(verifyEventSignature(signed(), "secret")).toBe(true);
    expect(verifyEventSignature(signed({ checksum: signed().signature.checksum.toUpperCase() }), "secret")).toBe(true);
  });
  it("rejects a changed value, another secret, unknown fields and a list that does not sign the transaction", () => {
    const changed = signed(); (changed.data.transaction as { status: string }).status = "DECLINED";
    expect(verifyEventSignature(changed, "secret")).toBe(false);
    expect(verifyEventSignature(signed(), "other")).toBe(false);
    expect(verifyEventSignature(signed({ properties: ["transaction.id", "transaction.__proto__"] }), "secret")).toBe(false);
    expect(verifyEventSignature(signed({ properties: ["transaction.status"], checksum: createHash("sha256").update("APPROVED1530291411secret").digest("hex") }), "secret")).toBe(false);
  });
});

describe("Wompi checkout address", () => {
  it("signs the server's amount with its expiration, and returns to the same private link", () => {
    const url = new URL(wompiCheckoutUrl(config, { reference: "novi-abc", amount: 79_900, returnPath: "/start/token/pago" }, new Date("2026-12-30T12:00:00Z")));
    expect(url.origin + url.pathname).toBe("https://checkout.wompi.co/p/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      "public-key": "pub_test_a", currency: "COP", "amount-in-cents": "7990000", reference: "novi-abc", "redirect-url": "https://novi.test/start/token/pago",
      "expiration-time": "2026-12-30T13:00:00.000Z",
      "signature:integrity": createHash("sha256").update("novi-abc7990000COP2026-12-30T13:00:00.000Ztest_integrity_c").digest("hex"),
    });
    expect(url.href).not.toMatch(/prv_|_integrity_|_events_/);
  });
  it("uses a new reference each time and refuses an impossible amount", () => {
    expect(newPaymentReference()).toMatch(/^novi-[a-z0-9]{32}$/);
    expect(newPaymentReference()).not.toBe(newPaymentReference());
    for (const amount of [0, -1, 1.5, Number.NaN]) expect(() => wompiCheckoutUrl(config, { reference: "novi-abc", amount, returnPath: "/" })).toThrow();
  });
});

describe("asking Wompi", () => {
  it("sends the private key only in the header and reads the transaction", async () => {
    const request = replies({ data: transaction });
    expect(await fetchWompiTransaction(config, transaction.id, request)).toMatchObject({ found: true, transaction: { status: "APPROVED" } });
    const [url, init] = vi.mocked(request).mock.calls[0];
    expect(url).toBe(`https://sandbox.wompi.co/v1/transactions/${transaction.id}`);
    expect(init).toMatchObject({ headers: { Authorization: "Bearer prv_test_b" }, redirect: "error" });
  });
  it("tells a missing transaction from a silence, and never calls with a strange id", async () => {
    expect(await fetchWompiTransaction(config, transaction.id, replies({}, 404))).toEqual({ found: false, reason: "not_found" });
    for (const request of [replies({}, 500), replies({}, 401), replies({ data: { ...transaction, id: "another-id" } }), replies({ data: { ...transaction, status: "NEW" } }),
      vi.fn(async () => { throw new Error("offline"); }) as unknown as typeof fetch]) {
      expect(await fetchWompiTransaction(config, transaction.id, request)).toEqual({ found: false, reason: "unavailable" });
    }
    const request = replies({});
    expect(await fetchWompiTransaction(config, "../merchants", request)).toEqual({ found: false, reason: "not_found" });
    expect(request).not.toHaveBeenCalled();
  });
  it("names the payment methods as Novi stores them", () => {
    expect(["CARD", "PSE", "NEQUI", "DAVIPLATA", "BANCOLOMBIA_TRANSFER", "BANCOLOMBIA_QR", "PCOL", null].map(paymentMethodOf))
      .toEqual(["card", "pse", "nequi", "daviplata", "bancolombia", "bancolombia", "other", "other"]);
  });
});

describe("syncing one transaction", () => {
  const database = (rpc: unknown, attempt: unknown = { project_id: PROJECT }) => ({
    rpc: vi.fn(async () => rpc),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: attempt, error: null }) }) }) }),
  });
  const run = (db: ReturnType<typeof database>, options = {}) =>
    syncWompiTransaction(db as never, config, transaction.id, { request: replies({ data: transaction }), ...options });
  vi.spyOn(console, "info").mockImplementation(() => {});

  it("records what Wompi answered and reports the sale once", async () => {
    const db = database({ data: { outcome: "recorded", project_id: PROJECT }, error: null });
    expect(await run(db)).toEqual({ ok: true, outcome: "recorded", projectId: PROJECT });
    expect(db.rpc).toHaveBeenCalledWith("record_gateway_transaction", expect.objectContaining({ p_environment: "sandbox", p_reference: "novi-abc",
      p_external_id: transaction.id, p_status: "APPROVED", p_amount_in_cents: 7_990_000, p_currency: "COP", p_method: "pse" }));
    expect(capi).toHaveBeenCalledExactlyOnceWith(PROJECT);
    await run(database({ data: { outcome: "unchanged", project_id: PROJECT }, error: null }));
    expect(capi).toHaveBeenCalledOnce();
  });
  it("opens the form only after recording a payment, and keeps the payment if that fails", async () => {
    const db = database({ data: { outcome: "recorded", project_id: PROJECT }, error: null });
    db.rpc.mockImplementation((async (name: string) => name === "record_gateway_transaction"
      ? { data: { outcome: "recorded", project_id: PROJECT }, error: null } : { data: null, error: { message: "private" } }) as never);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await run(db)).toMatchObject({ ok: true, outcome: "recorded" });
    expect(db.rpc).toHaveBeenLastCalledWith("open_onboarding_after_gateway_payment", { p_project_id: PROJECT });
    const quiet = database({ data: { outcome: "updated", project_id: PROJECT }, error: null });
    await run(quiet);
    expect(quiet.rpc).toHaveBeenCalledOnce();
  });
  it("does not record another order's transaction, and asks to retry when something did not answer", async () => {
    const other = database({ data: { outcome: "recorded" }, error: null }, { project_id: "22222222-2222-4222-8222-222222222222" });
    expect(await run(other, { projectId: PROJECT })).toEqual({ ok: false, reason: "other_project" });
    expect(other.rpc).not.toHaveBeenCalled();
    expect(await run(database({ data: null, error: { message: "down" } }))).toEqual({ ok: false, reason: "retry" });
    expect(await run(database({ data: null, error: null }), { request: replies({}, 500) })).toEqual({ ok: false, reason: "retry" });
    expect(await run(database({ data: null, error: null }), { request: replies({}, 404) })).toEqual({ ok: false, reason: "not_found" });
  });
});
