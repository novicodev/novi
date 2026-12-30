import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { sync, client, config } = vi.hoisted(() => ({ sync: vi.fn(), client: vi.fn(), config: vi.fn() }));
vi.mock("@/lib/payments/wompi/sync", () => ({ syncWompiTransaction: sync }));
vi.mock("@/lib/payments/wompi/config", () => ({ wompiConfig: config }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: client }));
import { GET } from "./route";

const secret = "s".repeat(32);
const get = (authorization = `Bearer ${secret}`) => GET(new Request("https://novi.test/api/cron/wompi", { headers: { authorization } }));
function rows(data: unknown, error: unknown = null) {
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "not", "order"]) query[name] = () => query;
  query.limit = async () => ({ data, error });
  client.mockReturnValue({ from: () => query });
}
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("needs the scheduler's secret and does nothing while Wompi is off", async () => {
  expect((await get()).status).toBe(401);
  vi.stubEnv("CRON_SECRET", secret);
  expect((await get("Bearer bad")).status).toBe(401);
  config.mockReturnValue(null);
  expect(await (await get()).json()).toEqual({ enabled: false });
  expect(client).not.toHaveBeenCalled();
});
it("checks each pending payment and one failure does not stop the rest", async () => {
  vi.stubEnv("CRON_SECRET", secret); config.mockReturnValue({ environment: "production" });
  rows([{ external_id: "a" }, { external_id: "b" }, { external_id: "c" }]);
  sync.mockResolvedValueOnce({ ok: false, reason: "retry" }).mockResolvedValueOnce({ ok: true, outcome: "recorded" }).mockResolvedValueOnce({ ok: true, outcome: "unchanged" });
  expect(await (await get()).json()).toEqual({ checked: 3, resolved: 1, failed: 1 });
  rows(null, { message: "private" });
  const down = await get();
  expect(down.status).toBe(503);
  expect(await down.json()).toEqual({ error: "check_unavailable" });
});
