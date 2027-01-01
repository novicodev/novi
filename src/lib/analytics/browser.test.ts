const choice = vi.hoisted(() => ({ ready: true }));
vi.mock("./advertising-choice", () => ({
  advertisingChoice: () => document.cookie.split("; ").includes("novi_ads_consent=granted") ? "granted" : null,
  advertisingReady: () => choice.ready,
}));
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearAdvertisingAttribution, browserAttribution, flushPublicEvents, trackPublicEvent } from "./browser";

beforeEach(() => {
  choice.ready = true;
  const map = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => map.set(key, value) });
  vi.stubGlobal("location", { search: "?utm_campaign=first&utm_source=meta&token=private&fbclid=abc" });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204 }));
});
afterEach(() => { clearAdvertisingAttribution(); vi.unstubAllGlobals(); });

describe("first available campaign and interaction recovery", () => {
  it("retains first contact through Novi navigation/configuration", () => {
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
    location.search = "?utm_campaign=second";
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
    location.search = "?family=cielo-floral&configured=1";
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
    expect(sessionStorage.getItem("novi:commercial-attribution:v1")).not.toContain("private");
  });
  it("preserves direct absence and drops advertising IDs when consent is revoked", () => {
    location.search = ""; expect(browserAttribution()).toBeNull();
    document.cookie = "novi_ads_consent=granted; _fbp=fb.1.1791403200000.456";
    location.search = "?utm_source=meta&fbclid=abc";
    expect(browserAttribution()).toMatchObject({ fbclid: "abc", _fbp: "fb.1.1791403200000.456", advertising_consent: true });
    document.cookie = "";
    expect(browserAttribution()).toEqual({ utm_source: "meta" });
  });
  it("captures the browser ID created after consent without rewriting first campaign or adopting a later click", () => {
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
    document.cookie = "novi_ads_consent=granted; _fbp=fb.1.1791403200000.456; _fbc=fb.1.1791403200000.later";
    location.search = "?utm_campaign=second&fbclid=later";
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta", advertising_consent: true, fbclid: "abc", _fbp: "fb.1.1791403200000.456" });
    document.cookie = "novi_ads_consent=denied";
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
  });
  it.each([
    ["with campaign tags", "?utm_source=meta&fbclid=abc", { utm_source: "meta" }],
    ["without campaign tags", "?fbclid=abc", {}],
  ])("keeps the arrival's ad click when it is accepted pages later, %s", (_name, search, tags) => {
    location.search = search;
    expect(browserAttribution() ?? {}).toEqual(tags);
    expect(sessionStorage.getItem("novi:commercial-attribution:v1") ?? "").not.toContain("abc");
    location.search = "?evento=xv";
    document.cookie = "novi_ads_consent=granted";
    expect(browserAttribution()).toEqual({ ...tags, advertising_consent: true, fbclid: "abc" });
    document.cookie = "novi_ads_consent=granted; _fbc=fb.1.1791403200000.abc; _fbp=fb.1.1791403200000.456";
    expect(browserAttribution()).toEqual({ ...tags, advertising_consent: true, fbclid: "abc", _fbc: "fb.1.1791403200000.abc", _fbp: "fb.1.1791403200000.456" });
  });
  it("forgets the arrival's ad click after a refusal", () => {
    browserAttribution();
    document.cookie = "novi_ads_consent=denied";
    clearAdvertisingAttribution();
    location.search = "";
    document.cookie = "novi_ads_consent=granted";
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
  });
  it("does not lose a consented ad click while a new page load confirms the choice", () => {
    document.cookie = "novi_ads_consent=granted";
    expect(browserAttribution()).toMatchObject({ fbclid: "abc" });
    location.search = "";
    document.cookie = "";
    choice.ready = false;
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
    document.cookie = "novi_ads_consent=granted";
    choice.ready = true;
    expect(browserAttribution()).toMatchObject({ utm_campaign: "first", fbclid: "abc", advertising_consent: true });
    document.cookie = "";
    browserAttribution();
    expect(sessionStorage.getItem("novi:commercial-attribution:v1")).not.toContain("abc");
  });
  it("retries a failed occurrence using the original ID and clears it on success", async () => {
    const request = vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    const occurrenceId = crypto.randomUUID();
    trackPublicEvent({ name: "ViewCatalog", occurrenceId, payload: {} });
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    await flushPublicEvents();
    expect(request).toHaveBeenCalledTimes(2);
    expect(JSON.parse(request.mock.calls[0][1]!.body as string).occurrenceId).toBe(occurrenceId);
    expect(request.mock.calls[1][1]!.body).toBe(request.mock.calls[0][1]!.body);
    expect(sessionStorage.getItem("novi:commercial-events:v1")).toBe("[]");
  });
});

it("removes advertising identifiers from local retries while preserving operational event identity", () => {
  const occurrenceId = crypto.randomUUID();
  sessionStorage.setItem("novi:commercial-events:v1", JSON.stringify([{ at: Date.now(), event: { name: "ViewCatalog", occurrenceId, payload: {}, attribution: { _fbp: "fb.1.1700000000000.123", fbclid: "old", advertising_consent: true, utm_source: "meta" } } }]));
  document.cookie = "novi_ads_consent=denied";
  clearAdvertisingAttribution();
  expect(JSON.parse(sessionStorage.getItem("novi:commercial-events:v1")!)[0].event).toMatchObject({ occurrenceId, attribution: { utm_source: "meta" } });
  expect(sessionStorage.getItem("novi:commercial-events:v1")).not.toContain("_fbp");
  expect(sessionStorage.getItem("novi:commercial-events:v1")).not.toContain("fbclid");
});
