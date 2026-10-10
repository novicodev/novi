import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("@/lib/analytics/server-consent", () => ({ serverConsent: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: vi.fn() }));
import { serverConsent } from "@/lib/analytics/server-consent";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { GET, POST } from "./route";
const rpc = vi.fn();
const id = "11111111-1111-4111-8111-111111111111";
const record = { id, state: "granted" as const, version: 1, revision: 1, expires_at: new Date(Date.now() + 86400000).toISOString() };
function request(body: unknown, origin = "https://novi.test") {
  return new NextRequest("https://novi.test/api/privacy", { method: "POST", headers: { origin, host: "novi.test", "content-type": "application/json", cookie: `novi_consent_id=${id}` }, body: JSON.stringify(body) });
}
beforeEach(() => {
  vi.stubEnv("SERVICE_REQUEST_HMAC_SECRET", "local-test-only-hmac-secret");
  rpc.mockReset(); rpc.mockResolvedValue({ data: true, error: null });
  vi.mocked(createServiceRoleClient).mockReturnValue({ rpc } as unknown as ReturnType<typeof createServiceRoleClient>);
  vi.mocked(serverConsent).mockResolvedValue(record);
});
describe("privacy preference endpoint", () => {
  it("creates an HttpOnly preference capability without granting a new visitor", async () => {
    vi.mocked(serverConsent).mockResolvedValue(null);
    const response = await GET(new NextRequest("https://novi.test/api/privacy"));
    expect(await response.json()).toMatchObject({ state: null });
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("persists using cookie identity, never a body-controlled ID or boolean", async () => {
    const response = await POST(request({ state: "granted", version: 1 }));
    expect(response.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("set_advertising_consent", { p_id: id, p_state: "granted", p_version: 1 });
    expect((await POST(request({ state: "granted", version: 1, id: crypto.randomUUID() }))).status).toBe(400);
    expect((await POST(request({ consent: true }))).status).toBe(400);
  });
  it("blocks CSRF and obsolete policy versions", async () => {
    expect((await POST(request({ state: "granted", version: 1 }, "https://evil.test"))).status).toBe(403);
    expect((await POST(request({ state: "granted", version: 2 }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("does not confirm measurement when persistence or verification fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    expect((await POST(request({ state: "granted", version: 1 }))).status).toBe(503);
    rpc.mockResolvedValue({ data: true, error: null });
    vi.mocked(serverConsent).mockResolvedValue(null);
    expect((await POST(request({ state: "granted", version: 1 }))).status).toBe(503);
  });
});
