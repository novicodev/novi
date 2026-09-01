import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Slice 3 (task 3.4) — project invitation implementation metadata.
 *
 * Spec: project-workspace — "Project Implementation Metadata".
 * - project_invitation_implementations is an MVP, Astro-neutral entity whose
 *   validated kind is 'astro' or 'novi'.
 * - MAY contain only kind, optional route_ref, optional deployment_ref,
 *   actor_user_id, and timestamps.
 * - Descriptive metadata: NOT an adapter, handoff, authorization grant, or
 *   publication trigger. Recording it MUST NOT alter event status,
 *   invitation publication, or public routing.
 *
 * Strict TDD: RED (tests reference not-yet-existing module) → GREEN →
 * triangulate (both kinds, refs optional, invalid kind rejected).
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
    const insertSingle = vi.fn();
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });
    const deleteEq2 = vi.fn();
    const deleteEq1 = vi.fn().mockReturnValue({ eq: deleteEq2 });
    const deleteChain = vi.fn().mockReturnValue({ eq: deleteEq1 });
    chains.set(name, {
      select,
      order,
      eqSelect,
      insert,
      insertSelect,
      insertSingle,
      delete: deleteChain,
      deleteEq1,
      deleteEq2,
    });
    select.mockReturnValue({ eq: eqSelect });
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

// ── Schemas ────────────────────────────────────────────────────────────────

describe("implementation schemas", () => {
  it("accepts kind astro with both refs", async () => {
    const { CreateImplementationSchema } = await import("./project-implementations");
    const result = CreateImplementationSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      kind: "astro",
      routeRef: "/invitations/[slug]",
      deploymentRef: "prod-astro",
    });
    expect(result.success).toBe(true);
  });

  it("accepts kind novi without refs (both optional)", async () => {
    const { CreateImplementationSchema } = await import("./project-implementations");
    const result = CreateImplementationSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      kind: "novi",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown kind (only astro|novi)", async () => {
    const { CreateImplementationSchema } = await import("./project-implementations");
    const result = CreateImplementationSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      kind: "vendor",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing kind", async () => {
    const { CreateImplementationSchema } = await import("./project-implementations");
    expect(
      CreateImplementationSchema.safeParse({
        projectId: "11111111-1111-4111-8111-111111111111",
      }).success,
    ).toBe(false);
  });
});

// ── Admin gate ─────────────────────────────────────────────────────────────

describe("project-implementations admin gate", () => {
  beforeEach(() => vi.resetModules());

  it("rejects an unauthenticated user before any data access", async () => {
    mockNoAuth();
    const { listProjectImplementations } = await import("./project-implementations");
    const result = await listProjectImplementations("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user before any fetch", async () => {
    mockNonAdminAuth();
    const { listProjectImplementations } = await import("./project-implementations");
    const result = await listProjectImplementations("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});

// ── listProjectImplementations ─────────────────────────────────────────────

describe("listProjectImplementations", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("returns an empty list for a project with no implementation metadata", async () => {
    const chains = mockTables({ project_invitation_implementations: {} });
    chains.get("project_invitation_implementations")!.order.mockResolvedValue({
      data: [],
      error: null,
    });

    const { listProjectImplementations } = await import("./project-implementations");
    const result = await listProjectImplementations("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual([]);
    expect(chains.get("project_invitation_implementations")!.eqSelect).toHaveBeenCalledWith(
      "project_id",
      "p1",
    );
  });

  it("returns astro and novi implementation rows scoped to the project", async () => {
    const chains = mockTables({ project_invitation_implementations: {} });
    chains.get("project_invitation_implementations")!.order.mockResolvedValue({
      data: [
        {
          id: "i1",
          project_id: "p1",
          kind: "astro",
          route_ref: "/invitations/[slug]",
          deployment_ref: null,
          actor_user_id: "admin-user-1",
          created_at: "2026-09-01T10:00:00Z",
        },
        {
          id: "i2",
          project_id: "p1",
          kind: "novi",
          route_ref: null,
          deployment_ref: "novi-prod",
          actor_user_id: "admin-user-1",
          created_at: "2026-09-01T11:00:00Z",
        },
      ],
      error: null,
    });

    const { listProjectImplementations } = await import("./project-implementations");
    const result = await listProjectImplementations("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toHaveLength(2);
    expect(result.data[0].kind).toBe("astro");
    expect(result.data[1].kind).toBe("novi");
    expect(result.data[1].deployment_ref).toBe("novi-prod");
  });
});

// ── createProjectImplementation ────────────────────────────────────────────

describe("createProjectImplementation", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("records astro metadata with the gated admin as actor", async () => {
    const chains = mockTables({ project_invitation_implementations: {} });
    chains.get("project_invitation_implementations")!.insertSingle.mockResolvedValue({
      data: { id: "i1" },
      error: null,
    });

    const { createProjectImplementation } = await import("./project-implementations");
    const result = await createProjectImplementation({
      projectId: "11111111-1111-4111-8111-111111111111",
      kind: "astro",
      routeRef: "/invitations/[slug]",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.implementation_id).toBe("i1");

    expect(chains.get("project_invitation_implementations")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: "11111111-1111-4111-8111-111111111111",
        kind: "astro",
        route_ref: "/invitations/[slug]",
        deployment_ref: null,
        actor_user_id: "admin-user-1",
      }),
    );
  });

  it("rejects an invalid kind before any write (no publication behavior)", async () => {
    const chains = mockTables({ project_invitation_implementations: {} });
    const { createProjectImplementation } = await import("./project-implementations");
    const result = await createProjectImplementation({
      projectId: "11111111-1111-4111-8111-111111111111",
      kind: "vendor",
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("VALIDATION_ERROR");
    expect(chains.get("project_invitation_implementations")!.insert).not.toHaveBeenCalled();
  });
});

// ── deleteProjectImplementation ────────────────────────────────────────────

describe("deleteProjectImplementation", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("deletes implementation metadata scoped to the project", async () => {
    const chains = mockTables({ project_invitation_implementations: {} });
    chains.get("project_invitation_implementations")!.deleteEq2.mockResolvedValue({
      error: null,
    });

    const { deleteProjectImplementation } = await import("./project-implementations");
    const result = await deleteProjectImplementation("p1", "i1");
    expect(result.success).toBe(true);
    expect(chains.get("project_invitation_implementations")!.deleteEq1).toHaveBeenCalledWith(
      "id",
      "i1",
    );
  });
});