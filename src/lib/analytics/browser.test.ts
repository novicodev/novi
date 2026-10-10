vi.mock("./advertising-choice", () => ({ advertisingChoice: () => document.cookie.split("; ").includes("novi_ads_consent=granted") ? "granted" : null }));
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearAdvertisingAttribution, browserAttribution, flushPublicEvents, trackPublicEvent } from "./browser";

beforeEach(() => {
  const map = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => map.set(key, value) });
  vi.stubGlobal("location", { search: "?utm_campaign=first&utm_source=meta&token=private&fbclid=abc" });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204 }));
});
afterEach(() => vi.unstubAllGlobals());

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
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta", advertising_consent: true, _fbp: "fb.1.1791403200000.456" });
    document.cookie = "novi_ads_consent=denied";
    expect(browserAttribution()).toEqual({ utm_campaign: "first", utm_source: "meta" });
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
