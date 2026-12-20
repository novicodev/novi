import { beforeEach, describe, expect, it, vi } from "vitest";
const { insert, savedSingle, maybeSingle, rpc, createServiceRoleClient, cookieStore, headerStore } = vi.hoisted(() => ({
  cookieStore: vi.fn(), headerStore: vi.fn(),
  insert: vi.fn(),
  savedSingle: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));
vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiEvent: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: cookieStore, headers: headerStore }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));
vi.mock("@/lib/analytics/server-consent", () => ({ serverConsent: vi.fn().mockResolvedValue(null) }));
import { serverConsent } from "@/lib/analytics/server-consent";
import { scheduleCapiEvent } from "@/lib/analytics/capi-immediate";
import { submitServiceRequest } from "./service-requests";
import { buildRequestQuote } from "@/lib/commercial/quote";
import { portfolioFamilies } from "@/lib/portfolio/catalog";
import { createRequestReference } from "@/lib/service-requests";

const leadEventId = "41111111-1111-4111-8111-111111111111";
const input = { contactName: "Ana Pérez", contactChannel: "whatsapp", contactValue: "+54 9 11 5555-0101", eventType: "boda", eventDate: "2030-06-15", message: "Celebración íntima", consent: true, honeypot: "", idempotencyKey: "request-key-12345678" };
describe("submitServiceRequest", () => {
  beforeEach(() => {
    vi.mocked(scheduleCapiEvent).mockClear();
    vi.unstubAllEnvs();
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "test-only-secret-with-enough-entropy");
    vi.stubEnv("NODE_ENV", "test");
    vi.mocked(serverConsent).mockResolvedValue(null);
    cookieStore.mockReset(); cookieStore.mockResolvedValue({ get: () => undefined });
    headerStore.mockReset(); headerStore.mockResolvedValue(new Headers({ "user-agent": "Synthetic browser" }));
    insert.mockReset(); insert.mockReturnValue({ select: vi.fn(() => ({ single: savedSingle })) });
    savedSingle.mockReset(); savedSingle.mockImplementation(async () => ({ data: {
      analytics_lead_id: leadEventId,
      public_ref: insert.mock.calls.at(-1)![0].public_ref,
      commercial_snapshot: insert.mock.calls.at(-1)![0].commercial_snapshot,
    }, error: null }));
    maybeSingle.mockReset(); maybeSingle.mockResolvedValue({ data: null, error: null });
    rpc.mockReset(); rpc.mockResolvedValue({ data: true, error: null });
    createServiceRoleClient.mockClear();
    createServiceRoleClient.mockReturnValue({
      from: vi.fn(() => ({
        insert,
        select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })),
      })),
      rpc,
    });
  });
  it("schedules only a persisted Lead, including an idempotent retry", async () => {
    expect(await submitServiceRequest(input)).toMatchObject({ success: true });
    expect(scheduleCapiEvent).toHaveBeenCalledWith(leadEventId);
    vi.mocked(scheduleCapiEvent).mockClear();
    maybeSingle.mockResolvedValue({ data: { public_ref: "sol-saved", analytics_lead_id: leadEventId }, error: null });
    expect(await submitServiceRequest(input)).toMatchObject({ success: true });
    expect(scheduleCapiEvent).toHaveBeenCalledWith(leadEventId);
    vi.mocked(scheduleCapiEvent).mockClear();
    expect(await submitServiceRequest({ ...input, consent: false })).toMatchObject({ success: false });
    expect(scheduleCapiEvent).not.toHaveBeenCalled();
  });
  it("captures server browser metadata only with separate advertising consent", async () => {
    vi.mocked(serverConsent).mockResolvedValue({ id: crypto.randomUUID(), state: "granted", version: 1, revision: 1, expires_at: new Date(Date.now() + 86400000).toISOString() });
    cookieStore.mockResolvedValue({ get: () => ({ value: "granted" }) });
    await submitServiceRequest({ ...input, attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" } });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ analytics_user_agent: "Synthetic browser", attribution: { advertising_consent: true, _fbp: "fb.1.1700000000000.123" } }));
  });
  it("strips client advertising claims and browser metadata without server consent", async () => {
    await submitServiceRequest({ ...input, attribution: { utm_campaign: "first", advertising_consent: true, _fbp: "fb.1.1700000000000.123" } });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ analytics_user_agent: null, attribution: { utm_campaign: "first" } }));
    expect(headerStore).not.toHaveBeenCalled();
  });
  it("persists approved commercial intent without calling grant or project RPCs", async () => {
    expect(await submitServiceRequest({ ...input, requestedPackageId: "11111111-1111-4111-8111-111111111111", eventType: "xv", familySlug: "rosa-ceremonial", variantSlug: "tul-floral", requestedAddons: ["novi-rsvp"], reviewedQuote: buildRequestQuote("rosa-ceremonial", "tul-floral", ["novi-rsvp"]) })).toMatchObject({ success: true });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ requested_addons: ["novi-rsvp"], requested_package_id: null }));
    expect(rpc.mock.calls.map((call) => call[0])).toEqual(["consume_service_request_rate_limit"]);
  });
  it("rejects unknown or incompatible requested services before persistence", async () => {
    expect(await submitServiceRequest({ ...input, requestedAddons: ["giftRegistry"] })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(insert).not.toHaveBeenCalled();
  });
  it("inserts only public fields and confirms", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const result = await submitServiceRequest(input);
    expect(result).toEqual({ success: true, data: { reference: createRequestReference(input.idempotencyKey),
        leadEventId, quote: null } });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ contact_name: "Ana Pérez", source: "landing" }));
    expect(createServiceRoleClient).toHaveBeenCalled();
    expect(insert.mock.calls[0][0]).not.toHaveProperty("status");
    expect(rpc).toHaveBeenCalledWith("consume_service_request_rate_limit", expect.objectContaining({
      p_fingerprint_hash: expect.any(String),
    }));
    expect(info).toHaveBeenCalledWith("service_request accepted", expect.objectContaining({
      requestId: expect.any(String), code: "ACCEPTED", latencyMs: expect.any(Number), status: "accepted",
    }));
    expect(JSON.stringify(info.mock.calls[0])).not.toContain(input.contactValue);
    expect(JSON.stringify(info.mock.calls[0])).not.toContain(input.idempotencyKey);
    info.mockRestore();
  });
  it("resolves a legacy family selection to the catalog primary variant", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

    await submitServiceRequest({ ...input, eventType: "xv", designSlug: "vino-editorial", reviewedQuote: buildRequestQuote("vino-editorial", "vino-tipografico", []) });

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      catalog_design_id: "vino-editorial",
      message: "Diseño elegido: N°02 Vino moderno · 02-A Vino tipográfico\n\nCelebración íntima",
    }));
    info.mockRestore();
  });
  it("persists the server-resolved family and variant labels", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

    await submitServiceRequest({
      ...input,
      familySlug: "jardin-encantado",
      variantSlug: "atardecer",
      reviewedQuote: buildRequestQuote("jardin-encantado", "atardecer", []),
      eventType: "xv",
    });

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      event_type: "xv",
      message: "Diseño elegido: N°01 Jardín verde · 01-B Atardecer\n\nCelebración íntima",
    }));
    info.mockRestore();
  });
  it("rejects unknown portfolio selections", async () => {
    const result = await submitServiceRequest({ ...input, designSlug: "private-client-project" });

    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(insert).not.toHaveBeenCalled();
  });
  it("rejects a variant that belongs to another family before persistence", async () => {
    const result = await submitServiceRequest({
      ...input,
      familySlug: "jardin-encantado",
      variantSlug: "luna-violeta",
    });

    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(insert).not.toHaveBeenCalled();
  });
  it("rejects a portfolio request that would exceed the database message limit", async () => {
    const result = await submitServiceRequest({
      ...input,
      designSlug: "vino-editorial",
      message: "a".repeat(500),
    });

    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(insert).not.toHaveBeenCalled();
  });
  it("confirms an idempotent retry before cooldown and preserves configured WhatsApp", async () => {
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "5491155550101");
    maybeSingle.mockResolvedValue({ data: { analytics_lead_id: leadEventId, public_ref: createRequestReference(input.idempotencyKey) }, error: null });
    const result = await submitServiceRequest(input);
    expect(result).toEqual({
      success: true,
      data: {
        reference: createRequestReference(input.idempotencyKey),
        leadEventId,
        quote: null,
        whatsappUrl: expect.stringContaining("https://wa.me/5491155550101"),
      },
    });
    expect(insert).not.toHaveBeenCalled();
  });
  it("returns a safe persistence error without WhatsApp", async () => {
    savedSingle.mockResolvedValue({ error: { code: "PGRST500", message: "secret database detail" } });
    const result = await submitServiceRequest({ ...input, idempotencyKey: "request-key-87654321" });
    expect(result).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" }); expect(JSON.stringify(result)).not.toContain("secret database detail");
  });
  it("fails safely when the HMAC secret is not configured", async () => {
    vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "");
    const result = await submitServiceRequest(input);
    expect(result).toMatchObject({ success: false, code: "CONFIGURATION_ERROR" });
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
  it("does not poison cooldown when persistence fails", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const retryInput = { ...input, contactValue: "+54 9 11 5555-0199" };
    savedSingle.mockResolvedValueOnce({ error: { code: "PGRST500", message: "temporary failure" } });
    savedSingle.mockResolvedValueOnce({ data: { analytics_lead_id: leadEventId, public_ref: "sol-saved", commercial_snapshot: null }, error: null });
    const first = await submitServiceRequest(retryInput);
    const second = await submitServiceRequest({ ...retryInput, idempotencyKey: "request-key-87654321" });
    expect(first).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" });
    expect(second).toMatchObject({ success: true });
    expect(insert).toHaveBeenCalledTimes(2);
  });
  it("rejects invalid input and honeypot before persistence", async () => {
    expect(await submitServiceRequest({ ...input, consent: false })).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(await submitServiceRequest({ ...input, honeypot: "filled" })).toMatchObject({ success: false, code: "ABUSE_REJECTED" }); expect(insert).not.toHaveBeenCalled();
  });
  it("rejects a distributed limit without inserting and logs only safe fields", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ data: false, error: null });

    const result = await submitServiceRequest({ ...input, idempotencyKey: "request-key-rate-limit" });

    expect(result).toMatchObject({ success: false, code: "RATE_LIMITED" });
    expect(insert).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("service_request rejected", expect.objectContaining({
      requestId: expect.any(String), code: "RATE_LIMITED", status: "rejected", latencyMs: expect.any(Number),
    }));
    expect(JSON.stringify(warn.mock.calls[0])).not.toContain(input.contactValue);
    expect(JSON.stringify(warn.mock.calls[0])).not.toContain(input.idempotencyKey);
    expect(info).not.toHaveBeenCalled();
    info.mockRestore(); warn.mockRestore();
  });
  it("fails closed when the distributed limiter is unavailable", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST500" } });

    const result = await submitServiceRequest(input);

    expect(result).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" });
    expect(insert).not.toHaveBeenCalled();
  });
  it("fails closed when the limiter call throws", async () => {
    rpc.mockRejectedValue(new Error("network detail"));

    const result = await submitServiceRequest(input);

    expect(result).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" });
    expect(insert).not.toHaveBeenCalled();
  });
  it.each([
    ["SERVICE_REQUEST_RATE_LIMIT_MAX", "0"],
    ["SERVICE_REQUEST_RATE_LIMIT_WINDOW_SECONDS", "not-a-number"],
  ])("fails closed when %s is invalid", async (variable, value) => {
    vi.stubEnv(variable, value);
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "5491155550101");

    const result = await submitServiceRequest(input);

    expect(result).toMatchObject({ success: false, code: "CONFIGURATION_ERROR" });
    expect(JSON.stringify(result)).not.toContain("https://wa.me/");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
  it("requires reviewing changed prices before consuming rate limit or inserting", async () => {
    const quote = buildRequestQuote("rosa-ceremonial", "tul-floral", ["novi-rsvp"]);
    const result = await submitServiceRequest({ ...input, eventType: "xv", familySlug: "rosa-ceremonial", variantSlug: "tul-floral", requestedAddons: ["novi-rsvp"], reviewedQuote: { ...quote, total: 1 } });
    expect(result).toMatchObject({ success: false, code: "QUOTE_REVIEW_REQUIRED", quote });
    expect(rpc).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
  it("persists and returns exactly the reviewed canonical evidence", async () => {
    const quote = buildRequestQuote("rosa-ceremonial", "tul-floral", ["novi-rsvp"]);
    expect(await submitServiceRequest({ ...input, eventType: "xv", familySlug: "rosa-ceremonial", variantSlug: "tul-floral", requestedAddons: ["novi-rsvp"], reviewedQuote: quote })).toMatchObject({ success: true, data: { quote } });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ commercial_snapshot: quote }));
  });
  it("recovers the existing reference and historical quote after an insertion race", async () => {
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "573244196436");
    const quote = { ...buildRequestQuote("vino-editorial", "vino-tipografico", []), total: 50000 };
    savedSingle.mockResolvedValue({ error: { code: "23505" } });
    maybeSingle.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: { analytics_lead_id: leadEventId, public_ref: "sol-123456789abc", commercial_snapshot: quote }, error: null });
    const result = await submitServiceRequest(input);
    expect(result).toMatchObject({ success: true, data: { reference: "sol-123456789abc", quote } });
    expect(maybeSingle).toHaveBeenCalledTimes(2);
    expect(result.success && new URL(result.data.whatsappUrl!).searchParams.get("text")).toContain("$50.000 COP");
  });
  it("does not attribute another unique constraint to an idempotent request", async () => {
    savedSingle.mockResolvedValue({ error: { code: "23505" } });
    expect(await submitServiceRequest(input)).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" });
  });
  it("returns historical evidence on retry despite a stale reviewed quote", async () => {
    vi.stubEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "573244196436");
    const quote = { ...buildRequestQuote("vino-editorial", "vino-tipografico", []), total: 50000 };
    maybeSingle.mockResolvedValue({ data: { analytics_lead_id: leadEventId, public_ref: "sol-123456789abc", commercial_snapshot: quote }, error: null });
    expect(await submitServiceRequest({ ...input, familySlug: "vino-editorial", variantSlug: "vino-tipografico" })).toMatchObject({ success: true, data: { quote } });
    expect(insert).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    const result = await submitServiceRequest(input);
    expect(result.success && new URL(result.data.whatsappUrl!).searchParams.get("text")).toContain("$50.000 COP");
    expect(JSON.stringify(result)).not.toContain(input.contactValue);
    expect(JSON.stringify(result)).not.toContain(input.message);
  });
  it("returns the row saved by the database rather than the transient submission", async () => {
    const savedQuote = { ...buildRequestQuote("cielo-floral", "cielo-luminoso", []), total: 45000 };
    savedSingle.mockResolvedValue({ data: { analytics_lead_id: leadEventId, public_ref: "sol-persisted", commercial_snapshot: savedQuote }, error: null });
    expect(await submitServiceRequest(input)).toMatchObject({ success: true, data: { reference: "sol-persisted", quote: savedQuote } });
  });
  it("does not confirm an insert without a returned persisted row", async () => {
    savedSingle.mockResolvedValue({ data: null, error: null });
    expect(await submitServiceRequest(input)).toMatchObject({ success: false, code: "PERSISTENCE_ERROR" });
  });

  describe("request eligibility at the server boundary", () => {
    it("replays original evidence after the catalog disables a previously valid design", async () => {
      const family = portfolioFamilies.find((item) => item.slug === "jardin-encantado")!;
      const original = family.requestEnabled;
      const quote = buildRequestQuote(family.slug, family.primaryVariant, []);
      maybeSingle.mockResolvedValue({ data: { public_ref: "sol-historical", commercial_snapshot: quote }, error: null });
      try {
        family.requestEnabled = false;
        expect(await submitServiceRequest({ ...input, familySlug: family.slug, variantSlug: family.primaryVariant, reviewedQuote: quote })).toMatchObject({ success: true, data: { reference: "sol-historical", quote } });
        expect(insert).not.toHaveBeenCalled();
        expect(rpc).not.toHaveBeenCalled();
      } finally { family.requestEnabled = original; }
    });
    it("rejects disabled designs and incompatible events before commercial side effects", async () => {
      for (const selection of [
        { familySlug: "luz-de-gracia", variantSlug: "arco-eucaristico", eventType: "first-communion" },
        { familySlug: "vino-editorial", variantSlug: "vino-tipografico", eventType: "boda" },
      ]) {
        expect(await submitServiceRequest({ ...input, ...selection })).toMatchObject({ success: false, code: "DESIGN_INELIGIBLE" });
      }
      expect(insert).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
    });
  });

});
