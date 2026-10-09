import { afterEach, expect, it, vi } from "vitest";
const { deliver, client } = vi.hoisted(() => ({ deliver: vi.fn(), client: vi.fn() }));
vi.mock("@/lib/analytics/capi", () => ({ capiConfig: () => process.env.META_CAPI_ENABLED === "true" ? {} : null, deliverCapi: deliver }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: client }));
import { GET } from "./route";
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
it("rejects missing, wrong and Unicode credentials before privileged work", async () => {
  for (const secret of ["", "a".repeat(32)]) {
    vi.stubEnv("CRON_SECRET", secret);
    for (const token of ["", "Bearer bad", `Bearer ${"é".repeat(32)}`]) expect((await GET(new Request("https://novi.test/api/cron/meta-capi", { headers: { authorization: token } }))).status).toBe(401);
  }
  expect(client).not.toHaveBeenCalled();
});
it("is inert when disabled; returns only counts and generic failure", async () => {
  const secret = "s".repeat(32); vi.stubEnv("CRON_SECRET", secret);
  const request = () => new Request("https://novi.test/api/cron/meta-capi", { headers: { authorization: `Bearer ${secret}` } });
  expect(await (await GET(request())).json()).toEqual({ enabled: false }); expect(client).not.toHaveBeenCalled();
  vi.stubEnv("META_CAPI_ENABLED", "true"); deliver.mockResolvedValue({ sent: 1 }); expect(await (await GET(request())).json()).toEqual({ sent: 1 });
  deliver.mockRejectedValue(new Error("private token")); const response = await GET(request()); expect(response.status).toBe(503); expect(await response.json()).toEqual({ error: "delivery_unavailable" });
});
