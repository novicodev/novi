import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectStatusTransitionSchema } from "@/lib/project-brief/schemas";
import { buildSharedRuntimeData } from "../../../tests/helpers/runtime-fixtures";

/**
 * Slice 2 (task 2.2) action tests for the project workspace:
 * - getProjectWorkspace: pre-fetch admin gate, empty brief state, indicators,
 *   never mirrors event/invitation data.
 * - transitionProjectStatus: lifecycle validation, actor-attributed audit
 *   entry, atomic status-guard update, no published target.
 *
 * The brief save (definition validation + revision) is covered by
 * create-project.test.ts / create-project-recovery.test.ts and re-exported
 * from this module as the single UI surface.
 */

// ── Mocks ──────────────────────────────────────────────────────────────────

const { createClient, createServiceRoleClient, from, rpc, getUser } = vi.hoisted(() => ({
  createClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));

/** Build a per-table chain mock; `from` routes by table name. */
type ChainMock = ReturnType<typeof vi.fn>;
function mockTables(tables: Record<string, unknown>) {
  const chains = new Map<string, Record<string, ChainMock>>();
  for (const name of Object.keys(tables)) {
    const select = vi.fn();
    const maybeSingle = vi.fn();
    const eqSelect = vi.fn().mockReturnValue({ maybeSingle });
    const eqUpdate = vi.fn();
    const selectUpdate = vi.fn();
    const eqUpdate2 = vi.fn().mockReturnValue({ select: selectUpdate });
    const update = vi.fn().mockReturnValue({ eq: eqUpdate });
    const insert = vi.fn();
    chains.set(name, {
      select,
      maybeSingle,
      eqSelect,
      eqUpdate,
      eqUpdate2,
      selectUpdate,
      update,
      insert,
    });
    // Route select(name) → { eq: eqSelect } ; update() → { eq: eqUpdate } ; insert() → { }
    select.mockReturnValue({ eq: eqSelect });
    eqUpdate.mockReturnValue({ eq: eqUpdate2 });
  }
  from.mockImplementation((table: string) => chains.get(table) ?? {});
  createServiceRoleClient.mockReturnValue({ from, rpc });
  return chains;
}

/** Mock the auth client (used by the admin gate) to return an admin user. */
function mockAdminAuth() {
  getUser.mockResolvedValue({
    data: { user: { id: "admin-user-1", app_metadata: { role: "admin" } } },
    error: null,
  });
  createClient.mockResolvedValue({ auth: { getUser } });
}

/** Mock the auth client to return null (unauthenticated). */
function mockNoAuth() {
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  createClient.mockResolvedValue({ auth: { getUser } });
}

/** Mock the auth client to return a non-admin user. */
function mockNonAdminAuth() {
  getUser.mockResolvedValue({
    data: { user: { id: "user-1", app_metadata: { role: "user" } } },
    error: null,
  });
  createClient.mockResolvedValue({ auth: { getUser } });
}

afterEach(() => {
  vi.clearAllMocks();
});

// ── Schemas ────────────────────────────────────────────────────────────────

describe("ProjectStatusTransitionSchema", () => {
  it("accepts a valid lifecycle target", async () => {
    const result = ProjectStatusTransitionSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      targetStatus: "ready",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty target status (shape boundary)", async () => {
    const result = ProjectStatusTransitionSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      targetStatus: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-string target status", async () => {
    expect(
      ProjectStatusTransitionSchema.safeParse({
        projectId: "11111111-1111-4111-8111-111111111111",
        targetStatus: 42,
      }).success,
    ).toBe(false);
  });

  it("rejects a missing project id", async () => {
    expect(
      ProjectStatusTransitionSchema.safeParse({ targetStatus: "ready" }).success,
    ).toBe(false);
  });
});

// ── getProjectWorkspace: pre-fetch admin gate ──────────────────────────────

describe("getProjectWorkspace — admin gate (pre-fetch)", () => {
  beforeEach(() => vi.resetModules());

  it("rejects an unauthenticated user before creating the service-role client", async () => {
    mockNoAuth();
    const { getProjectWorkspace } = await import("./project-brief");
    const result = await getProjectWorkspace("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user before any fetch", async () => {
    mockNonAdminAuth();
    const { getProjectWorkspace } = await import("./project-brief");
    const result = await getProjectWorkspace("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});

// ── getProjectWorkspace: empty brief state + indicators ────────────────────

describe("getProjectWorkspace — workspace DTO", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("returns NOT_FOUND when the project does not exist", async () => {
    const chains = mockTables({ projects: {}, events: {}, project_briefs: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { getProjectWorkspace } = await import("./project-brief");
    const result = await getProjectWorkspace("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("NOT_FOUND");
  });

  it("returns an EMPTY brief state for a project with event data but no brief", async () => {
    const chains = mockTables({ projects: {}, events: {}, project_briefs: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "p1", slug: "ana-boda", status: "draft" },
      error: null,
    });
    chains.get("events")!.maybeSingle.mockResolvedValue({
      data: {
        id: "e1",
        slug: "ana-boda-evento",
        name: "Evento",
        status: "draft",
        published_runtime: null,
      },
      error: null,
    });
    // No brief row → empty state
    chains.get("project_briefs")!.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { getProjectWorkspace } = await import("./project-brief");
    const result = await getProjectWorkspace("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.brief).toBeNull();
    expect(result.data.project.status).toBe("draft");
    expect(result.data.event?.status).toBe("draft");
    expect(result.data.event?.hasPublishedRuntime).toBe(false);
    expect(result.data.indicators.diverged).toBe(false);
    // No mirroring: the workspace read must never write event columns.
    expect(chains.get("events")!.update).not.toHaveBeenCalled();
    expect(chains.get("events")!.insert).not.toHaveBeenCalled();
  });

  it("exposes the saved-draft and published fingerprints for the derived order status", async () => {
    const chains = mockTables({ projects: {}, events: {}, project_briefs: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "p1", slug: "ana-boda", status: "in_progress" },
      error: null,
    });
    chains.get("events")!.maybeSingle.mockResolvedValue({
      data: {
        id: "e1",
        slug: "ana-boda-evento",
        name: "Evento",
        status: "published",
        published_runtime: null,
        runtime_draft_fingerprint: "draft-fp",
        runtime_published_fingerprint: "published-fp",
      },
      error: null,
    });
    chains.get("project_briefs")!.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { getProjectWorkspace } = await import("./project-brief");
    const result = await getProjectWorkspace("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.event?.draftFingerprint).toBe("draft-fp");
    expect(result.data.event?.publishedFingerprint).toBe("published-fp");
  });

  it("returns the brief and diverged indicators for approved + unpublished", async () => {
    const chains = mockTables({ projects: {}, events: {}, project_briefs: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "p1", slug: "ana-boda", status: "approved" },
      error: null,
    });
    chains.get("events")!.maybeSingle.mockResolvedValue({
      data: {
        id: "e1",
        slug: "ana-boda-evento",
        name: "Evento",
        status: "draft",
        published_runtime: null,
      },
      error: null,
    });
    chains.get("project_briefs")!.maybeSingle.mockResolvedValue({
      data: {
        project_id: "p1",
        definition_id: "brief-v1",
        definition_version: 1,
        revision: 2,
        title: "Boda de Ana",
        summary: "Salón Central",
        content: { notes: "x" },
        updated_at: "2026-09-01T00:00:00.000Z",
      },
      error: null,
    });

    const { getProjectWorkspace } = await import("./project-brief");
    const result = await getProjectWorkspace("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.brief?.revision).toBe(2);
    expect(result.data.brief?.title).toBe("Boda de Ana");
    expect(result.data.indicators.diverged).toBe(true);
    expect(result.data.indicators.summary).toContain("Aprobado");
    expect(result.data.indicators.summary).toContain("no publicada");
  });

  it("exposes the Shared Runtime link state only for a valid supported snapshot", async () => {
    const chains = mockTables({ projects: {}, events: {}, project_briefs: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "p1", slug: "ana-xv", status: "approved" },
      error: null,
    });
    chains.get("events")!.maybeSingle
      .mockResolvedValueOnce({
        data: {
          id: "e1",
          slug: "internal-event",
          name: "XV de Ana",
          status: "published",
          runtime_draft: null,
          published_runtime: { release: { implementationKey: "shared-runtime", version: 1 } },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          id: "e1",
          slug: "internal-event",
          name: "XV de Ana",
          status: "published",
          runtime_draft: null,
          published_runtime: buildSharedRuntimeData("ana-xv"),
        },
        error: null,
      });
    chains.get("project_briefs")!.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { getProjectWorkspace } = await import("./project-brief");
    const invalid = await getProjectWorkspace("p1");
    const valid = await getProjectWorkspace("p1");
    expect(invalid.success && invalid.data.event?.hasPublishedRuntime).toBe(false);
    expect(valid.success && valid.data.event?.hasPublishedRuntime).toBe(true);
  });
});

// ── transitionProjectStatus: gate, lifecycle, actor activity ───────────────

describe("transitionProjectStatus", () => {
  beforeEach(() => {
    vi.resetModules();
    rpc.mockReset();
  });

  it("rejects an unauthenticated user before any data access", async () => {
    mockNoAuth();
    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus(
      "11111111-1111-4111-8111-111111111111",
      "ready",
    );
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user", async () => {
    mockNonAdminAuth();
    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus(
      "11111111-1111-4111-8111-111111111111",
      "ready",
    );
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
  });

  it("rejects published as a target with INVALID_TRANSITION (no write)", async () => {
    mockAdminAuth();
    const chains = mockTables({ projects: {}, project_activity: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111", status: "review" },
      error: null,
    });

    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus("11111111-1111-4111-8111-111111111111", "published");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("INVALID_TRANSITION");
    // The atomic RPC is never called for an invalid transition.
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a backward transition from approved", async () => {
    mockAdminAuth();
    const chains = mockTables({ projects: {}, project_activity: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111", status: "approved" },
      error: null,
    });

    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus("11111111-1111-4111-8111-111111111111", "review");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("INVALID_TRANSITION");
      expect(result.error).toContain("approved");
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns NOT_FOUND for an unknown project", async () => {
    mockAdminAuth();
    const chains = mockTables({ projects: {}, project_activity: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({ data: null, error: null });

    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus("11111111-1111-4111-8111-111111111111", "ready");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("NOT_FOUND");
  });

  it("performs the transition atomically: guarded status update + actor-attributed activity in ONE RPC", async () => {
    mockAdminAuth();
    const chains = mockTables({ projects: {}, project_activity: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111", status: "draft" },
      error: null,
    });
    // The single atomic RPC succeeds.
    rpc.mockResolvedValue({
      data: { project_id: "11111111-1111-4111-8111-111111111111", status: "ready" },
      error: null,
    });

    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus("11111111-1111-4111-8111-111111111111", "ready");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual({ project_id: "11111111-1111-4111-8111-111111111111", status: "ready" });

    // The status update is guarded on the read status (WHERE status = current).
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith(
      "transition_project_status",
      expect.objectContaining({
        p_project_id: "11111111-1111-4111-8111-111111111111",
        p_target_status: "ready",
        p_expected_status: "draft",
        p_actor_user_id: "admin-user-1",
      }),
    );
    // The write is delegated to the RPC — no separate update()/insert() calls.
    expect(chains.get("projects")!.update).not.toHaveBeenCalled();
    expect(chains.get("project_activity")!.insert).not.toHaveBeenCalled();
  });

  it("fails with CONFLICT when the RPC returns a conflict (status guard, atomic)", async () => {
    mockAdminAuth();
    const chains = mockTables({ projects: {}, project_activity: {} });
    chains.get("projects")!.maybeSingle.mockResolvedValue({
      data: { id: "11111111-1111-4111-8111-111111111111", status: "draft" },
      error: null,
    });
    rpc.mockResolvedValue({
      data: null,
      error: {
        message: "Project status changed concurrently; reload and retry",
        code: "P0001",
        details: "P0001",
      },
    });

    const { transitionProjectStatus } = await import("./project-brief");
    const result = await transitionProjectStatus("11111111-1111-4111-8111-111111111111", "ready");
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("CONFLICT");
      expect(result.error).toContain("reload and retry");
    }
  });
});

// ── Brief save actions live in create-project (UI imports them directly) ───

describe("project-brief action surface", () => {
  it("exports the brief save action (revision + definition validation)", async () => {
    const { updateProjectBrief } = await import("./create-project");
    expect(typeof updateProjectBrief).toBe("function");
  });

  it("exports the brief create action", async () => {
    const { createProjectBrief } = await import("./create-project");
    expect(typeof createProjectBrief).toBe("function");
  });
});
