import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trackPersistedLead } from "./pixel";
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "12345");
  vi.stubGlobal("window", { fbq: vi.fn() });
  vi.stubGlobal("document", { cookie: "novi_ads_consent=granted" });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("optional consented Pixel", () => {
  it("reuses the installed provider and stable Lead identity without Purchase", () => {
    const eventId = crypto.randomUUID();
    trackPersistedLead(eventId); trackPersistedLead(eventId);
    expect(window.fbq).toHaveBeenCalledWith("track", "Lead", {}, { eventID: eventId });
    expect(vi.mocked(window.fbq!).mock.calls.filter((call) => call[0] === "track")).toHaveLength(1);
    expect(vi.mocked(window.fbq!).mock.calls.flat()).not.toContain("Purchase");
    expect(vi.mocked(window.fbq!).mock.calls.flat()).not.toContain("init");
  });
  it("requires both environment configuration and advertising consent", () => {
    document.cookie = ""; trackPersistedLead(crypto.randomUUID());
    expect(window.fbq).not.toHaveBeenCalled();
    document.cookie = "novi_ads_consent=granted";
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", ""); trackPersistedLead(crypto.randomUUID());
    expect(window.fbq).not.toHaveBeenCalled();
  });
  it("isolates provider failures from the saved request flow", () => {
    window.fbq = vi.fn(() => { throw new Error("provider offline"); });
    expect(() => trackPersistedLead(crypto.randomUUID())).not.toThrow();
  });
});
