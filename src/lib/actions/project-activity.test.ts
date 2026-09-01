import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Slice 3 (task 3.2) — minimal append-only project activity.
 *
 * Spec: project-collaboration — "Minimal Append-only Activity".
 * - project_activity is a minimal append-only audit log (project_id,
 *   actor_user_id, event_type, metadata, occurred_at). Not event sourcing.
 * - Clients MUST NOT update or delete entries (no such action surface; RLS
 *   has no UPDATE/DELETE policies).
 * - Metadata MUST be bounded and exclude secrets/credentials/PII.
 * - Ordering by occurred_at.
 *
 * Strict TDD: RED (tests reference not-yet-existing module) → GREEN →
 * triangulate (empty list, ordered list, bounded metadata, denied mutation).
 */

// ── Mocks ──────────────────────────────────────────────────────────────────

const { createClient, createServiceRoleClient, from, getUser } = vi.hoisted(() => ({
  createClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
  from: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));

type ChainMock = ReturnType<typeof vi.fn>;
function mockTables(tables: Record<string, unknown>) {
  const chains = new Map<string, Record<string, ChainMock>>();
  for (const name of Object.keys(tables)) {
    const select = vi.fn();
    const order = vi.fn();
    const eqSelect = vi.fn().mockReturnValue({ order });
    const limit = vi.fn();
    const insertSingle = vi.fn();
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });
    chains.set(name, { select, eqSelect, order, limit, insert, insertSelect, insertSingle });
    select.mockReturnValue({ eq: eqSelect });
    order.mockReturnValue({ limit });
  }
  from.mockImplementation((table: string) => chains.get(table) ?? {});
  createServiceRoleClient.mockReturnValue({ from });
  return chains;
}

function mockAdminAuth() {
  getUser.mockResolvedValue({
    data: { user: { id: "admin-user-1", app_metadata: { role: "admin" } } },
    error: null,
  });
  createClient.mockResolvedValue({ auth: { getUser } });
}

function mockNoAuth() {
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  createClient.mockResolvedValue({ auth: { getUser } });
}

function mockNonAdminAuth() {
  getUser.mockResolvedValue({
    data: { user: { id: "user-1", app_metadata: { role: "user" } } },
    error: null,
  });
  createClient.mockResolvedValue({ auth: { getUser } });
}

afterEach(() => vi.clearAllMocks());

// ── Module surface: append-only contract ───────────────────────────────────

describe("project-activity append-only surface", () => {
  it("does NOT export any update or delete action (append-only contract)", async () => {
    const mod = await import("./project-activity");
    expect("updateProjectActivity" in mod).toBe(false);
    expect("deleteProjectActivity" in mod).toBe(false);
    expect(typeof mod.listProjectActivity).toBe("function");
    expect(typeof mod.appendProjectActivity).toBe("function");
  });
});

// ── Admin gate ─────────────────────────────────────────────────────────────

describe("project-activity admin gate", () => {
  beforeEach(() => vi.resetModules());

  it("rejects an unauthenticated user before any data access", async () => {
    mockNoAuth();
    const { listProjectActivity } = await import("./project-activity");
    const result = await listProjectActivity("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user before any fetch", async () => {
    mockNonAdminAuth();
    const { listProjectActivity } = await import("./project-activity");
    const result = await listProjectActivity("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});

// ── listProjectActivity ────────────────────────────────────────────────────

describe("listProjectActivity", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("returns an empty list for a project with no activity", async () => {
    const chains = mockTables({ project_activity: {} });
    chains.get("project_activity")!.limit.mockResolvedValue({ data: [], error: null });

    const { listProjectActivity } = await import("./project-activity");
    const result = await listProjectActivity("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual([]);
    // Read scoped to the project.
    expect(chains.get("project_activity")!.eqSelect).toHaveBeenCalledWith("project_id", "p1");
  });

  it("returns activity entries ordered by occurred_at descending", async () => {
    const chains = mockTables({ project_activity: {} });
    chains.get("project_activity")!.limit.mockResolvedValue({
      data: [
        {
          id: "a2",
          event_type: "task_updated",
          actor_user_id: "admin-user-1",
          occurred_at: "2026-09-01T10:00:00Z",
          metadata: { task_id: "t1" },
        },
        {
          id: "a1",
          event_type: "project_created",
          actor_user_id: "admin-user-1",
          occurred_at: "2026-09-01T09:00:00Z",
          metadata: { slug: "ana-boda" },
        },
      ],
      error: null,
    });

    const { listProjectActivity } = await import("./project-activity");
    const result = await listProjectActivity("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toHaveLength(2);
    expect(result.data[0].event_type).toBe("task_updated");
    expect(result.data[1].event_type).toBe("project_created");
    // Ordering by occurred_at desc is requested from the DB.
    expect(chains.get("project_activity")!.order).toHaveBeenCalledWith(
      "occurred_at",
      expect.objectContaining({ ascending: false }),
    );
  });

  it("applies a bounded limit to the read", async () => {
    const chains = mockTables({ project_activity: {} });
    chains.get("project_activity")!.limit.mockResolvedValue({ data: [], error: null });

    const { listProjectActivity } = await import("./project-activity");
    await listProjectActivity("p1", 50);
    expect(chains.get("project_activity")!.limit).toHaveBeenCalledWith(50);
  });
});

// ── appendProjectActivity ──────────────────────────────────────────────────

describe("appendProjectActivity", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("appends an entry with the gated admin as actor and bounded metadata", async () => {
    const chains = mockTables({ project_activity: {} });
    chains.get("project_activity")!.insertSingle.mockResolvedValue({
      data: { id: "a1" },
      error: null,
    });

    const { appendProjectActivity } = await import("./project-activity");
    const result = await appendProjectActivity("p1", "task_updated", {
      task_id: "t1",
      status: "done",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.id).toBe("a1");

    expect(chains.get("project_activity")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: "p1",
        actor_user_id: "admin-user-1",
        event_type: "task_updated",
        metadata: { task_id: "t1", status: "done" },
        occurred_at: expect.any(String),
      }),
    );
  });

  it("strips forbidden keys (secrets, credentials) from metadata", async () => {
    const chains = mockTables({ project_activity: {} });
    chains.get("project_activity")!.insertSingle.mockResolvedValue({
      data: { id: "a1" },
      error: null,
    });

    const { appendProjectActivity } = await import("./project-activity");
    const result = await appendProjectActivity("p1", "task_updated", {
      task_id: "t1",
      password: "hunter2",
      api_key: "sk-123",
      note: "ok",
    });
    expect(result.success).toBe(true);
    expect(chains.get("project_activity")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { task_id: "t1", note: "ok" },
      }),
    );
  });

  it("rejects metadata that exceeds the bounded size", async () => {
    const chains = mockTables({ project_activity: {} });
    const { appendProjectActivity } = await import("./project-activity");
    const result = await appendProjectActivity("p1", "task_updated", {
      big: "x".repeat(20_000),
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("VALIDATION_ERROR");
    expect(chains.get("project_activity")!.insert).not.toHaveBeenCalled();
  });
});