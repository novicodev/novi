import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./advertising-choice", () => ({ advertisingChoice: vi.fn() }));
import { advertisingChoice } from "./advertising-choice";
import { revokePixelConsent, trackPageView, trackPersistedLead, trackContact } from "./pixel";
beforeEach(() => {
  vi.mocked(advertisingChoice).mockReturnValue("granted");
  vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "12345");
  vi.stubGlobal("window", { fbq: vi.fn() });
  vi.stubGlobal("document", { cookie: "novi_ads_consent=granted" });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("optional consented Pixel", () => {
  it("tracks Contact once per click ID, separately from Lead, with consent only", () => {
    const eventId = crypto.randomUUID();
    trackContact(eventId); trackContact(eventId);
    expect(window.fbq).toHaveBeenCalledWith("track", "Contact", {}, { eventID: eventId });
    expect(vi.mocked(window.fbq!).mock.calls.filter((call) => call[1] === "Contact")).toHaveLength(1);
    vi.mocked(advertisingChoice).mockReturnValue("denied");
    trackContact(crypto.randomUUID());
    expect(vi.mocked(window.fbq!).mock.calls.filter((call) => call[1] === "Contact")).toHaveLength(1);
  });
  it("reuses the installed provider and stable Lead identity without Purchase", () => {
    const eventId = crypto.randomUUID();
    trackPersistedLead(eventId); trackPersistedLead(eventId);
    expect(window.fbq).toHaveBeenCalledWith("track", "Lead", {}, { eventID: eventId });
    expect(vi.mocked(window.fbq!).mock.calls.filter((call) => call[0] === "track")).toHaveLength(1);
    expect(vi.mocked(window.fbq!).mock.calls.flat()).not.toContain("Purchase");
    expect(vi.mocked(window.fbq!).mock.calls.flat()).not.toContain("init");
  });
  it("tracks consented page views and stops tracking after refusal", () => {
    trackPageView();
    expect(window.fbq).toHaveBeenCalledWith("track", "PageView");
    vi.mocked(advertisingChoice).mockReturnValue("denied");
    revokePixelConsent();
    const tracked = vi.mocked(window.fbq!).mock.calls.filter((call) => call[0] === "track").length;
    trackPageView(); trackPersistedLead(crypto.randomUUID());
    expect(window.fbq).toHaveBeenCalledWith("consent", "revoke");
    expect(vi.mocked(window.fbq!).mock.calls.filter((call) => call[0] === "track")).toHaveLength(tracked);
  });
  it("requires both environment configuration and advertising consent", () => {
    vi.mocked(advertisingChoice).mockReturnValue(null); trackPersistedLead(crypto.randomUUID());
    expect(window.fbq).not.toHaveBeenCalled();
    vi.mocked(advertisingChoice).mockReturnValue("granted");
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", ""); trackPersistedLead(crypto.randomUUID());
    expect(window.fbq).not.toHaveBeenCalled();
  });
  it("isolates provider failures from the saved request flow", () => {
    window.fbq = vi.fn(() => { throw new Error("provider offline"); });
    expect(() => trackPersistedLead(crypto.randomUUID())).not.toThrow();
  });
});
