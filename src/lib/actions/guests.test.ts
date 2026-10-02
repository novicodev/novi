import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminGate, createServiceRoleClient } = vi.hoisted(() => ({
  requireAdminGate: vi.fn(),
  createServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/auth/admin-gate", () => ({ requireAdminGate }));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient }));

import { createGuests, listGuests, updateGuestStatus } from "./guests";

/**
 * Minimal chainable query-builder mock: every method returns the builder for
 * chaining unless a handler is registered for it (terminal methods like
 * insert/maybeSingle/order). All calls are recorded per method name.
 */
function chainable(
  handlers: Record<string, (...args: unknown[]) => unknown>
) {
  const calls: Record<string, ReturnType<typeof vi.fn>> = {};
  const proxy = new Proxy({} as Record<string, unknown>, {
    get(_target, prop: string) {
      if (prop === "then") return undefined;
      if (!(prop in calls)) {
        calls[prop] = vi.fn((...args: unknown[]) => {
          const handler = handlers[prop];
          return handler ? handler(...args) : proxy;
        });
      }
      return calls[prop];
    },
  });
  return { proxy, calls };
}

function supabaseMock(
  handlers: Record<string, (...args: unknown[]) => unknown>
) {
  const chain = chainable(handlers);
  const from = vi.fn(() => chain.proxy);
  return { supabase: { from, rpc: vi.fn().mockResolvedValue({ data: true, error: null }) }, from, calls: chain.calls };
}

const GUEST_ROW = {
  id: "g1",
  slug: "demo",
  token: "t".repeat(24),
  name: "Ana",
  email: null,
  phone: null,
  cupos: 1,
  treatment: null,
  status: "pending",
  created_at: "2026-08-25T00:00:00Z",
  updated_at: "2026-08-25T00:00:00Z",
};

describe("guest admin actions authorization", () => {
  beforeEach(() => {
    requireAdminGate.mockReset();
    createServiceRoleClient.mockReset();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
  });

  it("rejects every action for an unauthenticated or non-admin caller", async () => {
    requireAdminGate.mockResolvedValue({ authorized: false, error: "Admin authorization required", code: "UNAUTHORIZED" });

    await expect(createGuests("evt-1", "Ana")).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
    await expect(listGuests("evt-1")).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
    await expect(updateGuestStatus("g-1", "confirmed")).resolves.toMatchObject({
      success: false,
      code: "UNAUTHORIZED",
    });
  });
});

describe("createGuests", () => {
  beforeEach(() => {
    requireAdminGate.mockReset();
    createServiceRoleClient.mockReset();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
  });

  it("mints only valid lines with url-safe tokens, status pending, cupos and treatment, bound to the event slug", async () => {
    const { supabase, calls } = supabaseMock({
      maybeSingle: () => ({ data: { slug: "demo" }, error: null }),
      insert: () => ({ error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await createGuests(
      "evt-1",
      "Ana María | +54 11 5555\nJuan\nLuis | 4\nSofi; 2; a\nMal | zz"
    );

    expect(result.success).toBe(true);

    // The event's slug is resolved FIRST (the guest's context key — no FK).
    expect(supabase.from).toHaveBeenCalledWith("events");
    expect(calls.eq.mock.calls[0]).toEqual(["id", "evt-1"]);
    expect(supabase.from).toHaveBeenCalledWith("guests");

    const rows = calls.insert.mock.calls[0][0] as Array<{
      name: string;
      status: string;
      slug: string;
      token: string;
      email: string | null;
      phone: string | null;
      cupos: number;
      treatment: string | null;
    }>;
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.name)).toEqual(["Ana María", "Juan", "Luis", "Sofi"]);
    expect(rows.map((r) => r.phone)).toEqual(["+54 11 5555", null, null, null]);
    expect(rows.map((r) => r.email)).toEqual([null, null, null, null]);
    expect(rows.map((r) => r.cupos)).toEqual([1, 1, 4, 2]);
    expect(rows.map((r) => r.treatment)).toEqual([null, null, null, "a"]);
    for (const row of rows) {
      expect(row.slug).toBe("demo");
      expect(row).not.toHaveProperty("event_id");
      expect(row.status).toBe("pending");
      expect(row.token).toMatch(/^[A-Za-z0-9_-]{24,64}$/);
    }
    expect(rows[0].token).not.toBe(rows[1].token);

    expect(result).toMatchObject({
      success: true,
      data: { created: 4, errors: [{ line: 5, message: expect.any(String) }] },
    });
  });

  it("returns VALIDATION_ERROR without inserting when no line parses", async () => {
    const { supabase } = supabaseMock({ insert: () => ({ error: null }) });
    createServiceRoleClient.mockReturnValue(supabase);

    // Every line errors: "| +54" has an empty name; the rest are blank/skipped.
    const result = await createGuests("evt-1", "| +54\n");

    expect(result).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("binds project-owned guests to the project public slug", async () => {
    const maybeSingle = vi
      .fn()
      .mockReturnValueOnce({ data: { slug: "event-internal", project_id: "project-1" }, error: null })
      .mockReturnValueOnce({ data: { slug: "project-public" }, error: null });
    const { supabase, calls } = supabaseMock({
      maybeSingle,
      insert: () => ({ error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await createGuests("evt-1", "Ana");

    expect(result.success).toBe(true);
    const rows = calls.insert.mock.calls[0][0] as Array<{ slug: string }>;
    expect(rows[0].slug).toBe("project-public");
    expect(calls.eq.mock.calls).toContainEqual(["id", "project-1"]);
  });

  it("returns NOT_FOUND when the event does not resolve (no slug to bind)", async () => {
    const { supabase } = supabaseMock({
      maybeSingle: () => ({ data: null, error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await createGuests("evt-999", "Ana");

    expect(result).toMatchObject({ success: false, code: "NOT_FOUND", errors: [] });
    expect(supabase.from).toHaveBeenCalledWith("events");
    expect(supabase.from).not.toHaveBeenCalledWith("guests");
  });

  it("keeps the parsed per-line errors in the failure payload when the DB insert fails", async () => {
    const { supabase } = supabaseMock({
      maybeSingle: () => ({ data: { slug: "demo" }, error: null }),
      insert: () => ({ error: { code: "42P01", message: 'relation "guests" does not exist' } }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await createGuests("evt-1", "Ana\nMal | zz");

    expect(result).toMatchObject({
      success: false,
      code: "DB_ERROR",
      error: expect.any(String),
      errors: [{ line: 2, message: expect.any(String) }],
    });
  });
});

describe("listGuests", () => {
  beforeEach(() => {
    requireAdminGate.mockReset();
    createServiceRoleClient.mockReset();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
  });

  it("returns guests with per-status counts and the public slug, filtered by slug", async () => {
    const rows = [
      { ...GUEST_ROW, status: "pending" },
      { ...GUEST_ROW, id: "g2", status: "confirmed" },
      { ...GUEST_ROW, id: "g3", status: "pending" },
    ];
    const { supabase, calls } = supabaseMock({
      maybeSingle: () => ({ data: { slug: "demo" }, error: null }),
      order: () => ({ data: rows, error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await listGuests("evt-1");

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.slug).toBe("demo");
      expect(result.data.guests).toHaveLength(3);
      expect(result.data.counts).toEqual({
        pending: 2,
        confirmed: 1,
        declined: 0,
        total: 3,
      });
    }

    // Guests are read by `slug = event.slug` (no event FK), and the select
    // never references the dropped event_id column but does carry cupos +
    // treatment.
    expect(calls.eq.mock.calls).toContainEqual(["slug", "demo"]);
    const guestSelect = calls.select.mock.calls[1]?.[0] as string;
    expect(guestSelect).toContain("slug");
    expect(guestSelect).toContain("cupos");
    expect(guestSelect).toContain("treatment");
    expect(guestSelect).not.toContain("event_id");
  });

  it("lists project-owned guests by the project public slug", async () => {
    const rows = [{ ...GUEST_ROW, slug: "project-public" }];
    const maybeSingle = vi
      .fn()
      .mockReturnValueOnce({ data: { slug: "event-internal", project_id: "project-1" }, error: null })
      .mockReturnValueOnce({ data: { slug: "project-public" }, error: null });
    const { supabase, calls } = supabaseMock({
      maybeSingle,
      order: () => ({ data: rows, error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await listGuests("evt-1");

    expect(result).toMatchObject({ success: true, data: { slug: "project-public" } });
    expect(calls.eq.mock.calls).toContainEqual(["slug", "project-public"]);
  });

  it("returns NOT_FOUND when the event does not exist", async () => {
    const { supabase } = supabaseMock({
      maybeSingle: () => ({ data: null, error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    await expect(listGuests("evt-x")).resolves.toMatchObject({
      success: false,
      code: "NOT_FOUND",
    });
  });
});

describe("updateGuestStatus", () => {
  beforeEach(() => {
    requireAdminGate.mockReset();
    createServiceRoleClient.mockReset();
    requireAdminGate.mockResolvedValue({ authorized: true, data: { user_id: "admin-1" } });
  });

  it("rejects a status outside pending|confirmed|declined without touching the db", async () => {
    const { supabase } = supabaseMock({});
    createServiceRoleClient.mockReturnValue(supabase);

    await expect(updateGuestStatus("g-1", "maybe")).resolves.toMatchObject({
      success: false,
      code: "VALIDATION_ERROR",
    });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("updates the row with the parsed status and returns success when a row matches", async () => {
    const { supabase, calls } = supabaseMock({
      maybeSingle: () => ({ data: { id: "g-1",slug: "demo" }, error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    const result = await updateGuestStatus("g-1", "confirmed");

    expect(result).toEqual({ success: true, data: null });
    expect(supabase.from).toHaveBeenCalledWith("guests");
    expect(calls.update.mock.calls[0][0]).toEqual({ status: "confirmed" });
    expect(calls.eq.mock.calls[0]).toEqual(["id", "g-1"]);
  });

  it("returns NOT_FOUND when no row matches the id", async () => {
    const { supabase } = supabaseMock({
      maybeSingle: () => ({ data: null, error: null }),
    });
    createServiceRoleClient.mockReturnValue(supabase);

    await expect(updateGuestStatus("g-missing", "declined")).resolves.toMatchObject({
      success: false,
      code: "NOT_FOUND",
    });
  });
});
