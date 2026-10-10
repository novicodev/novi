import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: vi.fn() }));
import { createServiceRoleClient } from "@/lib/supabase/server";
import { serverConsent } from "./server-consent";
const lookup = vi.fn();
const record = { id: crypto.randomUUID(), state: "granted", version: 1, revision: 2, expires_at: new Date(Date.now() + 86400000).toISOString() };
beforeEach(() => {
  lookup.mockResolvedValue({ data: record, error: null });
  vi.mocked(createServiceRoleClient).mockReturnValue({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: lookup }) }) }) } as unknown as ReturnType<typeof createServiceRoleClient>);
});
describe("server advertising source of truth", () => {
  it("never accepts the legacy cookie boolean and returns only persisted choices", async () => {
    expect(await serverConsent("granted")).toBeNull();
    expect(await serverConsent(undefined)).toBeNull();
    expect(await serverConsent(record.id)).toEqual(record);
  });
  it.each([
    { data: null, error: null },
    { data: record, error: { message: "offline" } },
    { data: { ...record, version: 2 }, error: null },
    { data: { ...record, expires_at: "2000-01-01" }, error: null },
  ])("fails closed for unknown, failed, obsolete or expired authorization", async (result) => {
    lookup.mockResolvedValue(result);
    expect(await serverConsent(record.id)).toBeNull();
  });
});
