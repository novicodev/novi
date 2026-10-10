import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./browser", () => ({ clearAdvertisingAttribution: vi.fn() }));
vi.mock("./pixel", () => ({ revokePixelConsent: vi.fn() }));
import { revokePixelConsent } from "./pixel";
const expiresAt = new Date(Date.now() + 86400000).toISOString();
beforeEach(() => {
  vi.resetModules();
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("location", { hostname: "www.novi.test" });
  vi.mocked(revokePixelConsent).mockClear();
});
afterEach(() => vi.unstubAllGlobals());
describe("server-confirmed advertising preferences", () => {
  it("starts unknown and restores a persisted choice only after lookup", async () => {
    const state = await import("./advertising-choice");
    expect(state.advertisingChoice()).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ state: "granted", expiresAt })));
    await state.refreshAdvertising();
    expect(state.advertisingChoice()).toBe("granted");
  });
  it("never treats legacy cookies or a failed acceptance as authorization", async () => {
    document.cookie = "novi_ads_consent=granted";
    const state = await import("./advertising-choice");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ state: null }, { status: 503 })));
    await expect(state.chooseAdvertising("granted")).rejects.toThrow("consent_not_saved");
    expect(state.advertisingChoice()).toBeNull();
  });
  it("stops locally before saving refusal, cleans IDs and retries a failed refusal on reload", async () => {
    const state = await import("./advertising-choice");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ state: "granted", expiresAt })));
    await state.chooseAdvertising("granted");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const failed = state.chooseAdvertising("denied");
    expect(state.advertisingChoice()).toBe("denied");
    expect(document.cookie).toContain("Max-Age=0");
    expect(revokePixelConsent).toHaveBeenCalled();
    await expect(failed).rejects.toThrow("offline");
    expect(localStorage.getItem("novi:pending-advertising-refusal")).toBe("1");
    vi.resetModules();
    const restored = await import("./advertising-choice");
    const transport = vi.fn().mockResolvedValue(Response.json({ state: "denied", expiresAt }));
    vi.stubGlobal("fetch", transport);
    await restored.refreshAdvertising();
    expect(transport).toHaveBeenCalledWith("/api/privacy", expect.objectContaining({ method: "POST" }));
    expect(restored.advertisingChoice()).toBe("denied");
  });
  it("allows a new explicit acceptance and rejects expired authorization", async () => {
    const state = await import("./advertising-choice");
    const transport = vi.fn().mockResolvedValueOnce(Response.json({ state: "denied", expiresAt })).mockResolvedValueOnce(Response.json({ state: "granted", expiresAt }));
    vi.stubGlobal("fetch", transport);
    await state.chooseAdvertising("denied"); await state.chooseAdvertising("granted");
    expect(state.advertisingChoice()).toBe("granted");
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(expiresAt) + 1);
    expect(state.advertisingChoice()).toBeNull();
    vi.restoreAllMocks();
  });
  it("does not restore a stale GET grant after a newer refusal", async () => {
    const state = await import("./advertising-choice");
    let finish!: (value: Response) => void;
    const transport = vi.fn().mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; })).mockResolvedValueOnce(Response.json({ state: "denied", expiresAt }));
    vi.stubGlobal("fetch", transport);
    const lookup = state.refreshAdvertising();
    await state.chooseAdvertising("denied");
    finish(Response.json({ state: "granted", expiresAt })); await lookup;
    expect(state.advertisingChoice()).toBe("denied");
  });
});

it("keeps an unsaved refusal and exposes its failure after a second reload retry fails", async () => {
  localStorage.setItem("novi:pending-advertising-refusal", "1");
  const state = await import("./advertising-choice");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  await state.refreshAdvertising();
  expect(state.advertisingChoice()).toBe("denied");
  expect(state.advertisingReady()).toBe(true);
  expect(state.advertisingProblem()).toBe("save");
  expect(state.advertisingSaving()).toBe(false);
  expect(localStorage.getItem("novi:pending-advertising-refusal")).toBe("1");
});
it("does not replace a newer confirmed choice when an older lookup fails", async () => {
  const state = await import("./advertising-choice");
  let fail!: (reason: Error) => void;
  const transport = vi.fn().mockImplementationOnce(() => new Promise<Response>((_, reject) => { fail = reject; })).mockResolvedValueOnce(Response.json({ state: "granted", expiresAt }));
  vi.stubGlobal("fetch", transport);
  const lookup = state.refreshAdvertising();
  await state.chooseAdvertising("granted");
  fail(new Error("older request offline")); await lookup;
  expect(state.advertisingChoice()).toBe("granted");
});
it("persists refusal even when advertising cookie cleanup is unavailable", async () => {
  const state = await import("./advertising-choice");
  vi.stubGlobal("document", Object.defineProperty({}, "cookie", { set: () => { throw new Error("cookies disabled"); } }));
  const transport = vi.fn().mockResolvedValue(Response.json({ state: "denied", expiresAt }));
  vi.stubGlobal("fetch", transport);
  await state.chooseAdvertising("denied");
  expect(state.advertisingChoice()).toBe("denied");
  expect(transport).toHaveBeenCalledWith("/api/privacy", expect.objectContaining({ method: "POST" }));
});
