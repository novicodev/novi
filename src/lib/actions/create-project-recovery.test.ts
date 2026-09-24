import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Recovery tests for Slice 1R — atomic concurrency, atomic create,
 * admin authorization, stored definition read, activity metadata bounds.
 *
 * These tests cover the recovered Slice 1R contract and PASS against the
 * current implementation (GREEN since the recovery batch).
 */

// ── Mocks ──────────────────────────────────────────────────────────────────

const { createClient, createServiceRoleClient, from, rpc, getUser } =
  vi.hoisted(() => ({
    createClient: vi.fn(),
    createServiceRoleClient: vi.fn(),
    from: vi.fn(),
    rpc: vi.fn(),
    getUser: vi.fn(),
  }));

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));

// ── Helpers ────────────────────────────────────────────────────────────────

function mockServiceClient() {
  const maybeSingleMock = vi.fn();
  const eqSelectMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
  const selectMock = vi.fn().mockReturnValue({ eq: eqSelectMock });

  const selectUpdateMock = vi.fn();
  const eqUpdate2Mock = vi.fn().mockReturnValue({ select: selectUpdateMock });
  const eqUpdateMock = vi.fn().mockReturnValue({ eq: eqUpdate2Mock });
  const updateMock = vi.fn().mockReturnValue({ eq: eqUpdateMock });

  const eqInsertMock = vi.fn();
  const insertMock = vi.fn().mockReturnValue({ eq: eqInsertMock });

  const singleMock = vi.fn();
  const selectInsertMock = vi.fn().mockReturnValue({ eq: eqInsertMock, single: singleMock });

  const tableChain = {
    select: selectMock,
    insert: insertMock,
    update: updateMock,
    eq: vi.fn(), // top-level eq (unused but safe)
    single: singleMock,
    maybeSingle: maybeSingleMock,
  };
  from.mockReturnValue(tableChain);
  createServiceRoleClient.mockReturnValue({ from, rpc });
  return {
    maybeSingleMock,
    eqSelectMock,
    selectMock,
    eqUpdateMock,
    eqUpdate2Mock,
    selectUpdateMock,
    updateMock,
    eqInsertMock,
    insertMock,
    singleMock,
    selectInsertMock,
  };
}

/** Mock the auth client (used by requireAdminGate) to return an admin user. */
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

// ── 1. Atomic concurrency: updateProjectBrief must verify affected rows ────

describe("Recovery: updateProjectBrief atomic concurrency", () => {
  beforeEach(async () => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("returns CONFLICT when atomic update affects 0 rows (revision mismatch)", async () => {
    // Arrange: Supabase returns no error but 0 rows affected
    const mocks = mockServiceClient();
    // Read returns current brief with definition info
    mocks.maybeSingleMock.mockResolvedValue({
      data: { revision: 2, definition_id: "brief-v1", definition_version: 1 },
      error: null,
    });
    // Atomic update returns no error but 0 rows affected (empty data array)
    mocks.selectUpdateMock.mockResolvedValue({ data: [], error: null });

    const { updateProjectBrief } = await import("./create-project");
    const result = await updateProjectBrief("proj-1", {
      title: "Updated",
      summary: "Updated summary",
      expectedRevision: 1, // stale
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("REVISION_CONFLICT");
    }
  });

  it("returns success only when atomic update affects exactly 1 row", async () => {
    const mocks = mockServiceClient();
    mocks.maybeSingleMock.mockResolvedValue({
      data: { revision: 2, definition_id: "brief-v1", definition_version: 1 },
      error: null,
    });
    // Atomic update returns 1 affected row
    mocks.selectUpdateMock.mockResolvedValue({ data: [{ project_id: "proj-1" }], error: null });

    const { updateProjectBrief } = await import("./create-project");
    const result = await updateProjectBrief("proj-1", {
      title: "Updated",
      summary: "Updated summary",
      expectedRevision: 2, // matches
    });

    expect(result.success).toBe(true);
  });
});

// ── 2. Atomic create: must create Project + Event + Brief + Activity ───────

describe("Recovery: createProjectWithBrief atomic transaction", () => {
  beforeEach(async () => {
    vi.resetModules();
    mockAdminAuth();
    mockServiceClient();
  });

  it("exists and returns PROJECT_EXISTS when project already has a brief", async () => {
    // RPC returns conflict
    rpc.mockResolvedValue({ data: null, error: { code: "23505", message: "unique_violation" } });

    const { createProjectWithBrief } = await import("./create-project");
    const result = await createProjectWithBrief({
      customerId: "cust-1",
      orderId: "ord-1",
      packageId: "pkg-1",
      projectMode: "legacy-template",
      templateId: "11111111-1111-4111-8111-111111111111",
      slug: "test-project",
      formAnswers: {},
      briefTitle: "Brief",
      briefSummary: "Summary",
      operationalReason: "Proyecto excepcional solicitado por operaciones",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("PROJECT_EXISTS");
    }
  });

  it("returns validation error for missing required fields", async () => {
    const { createProjectWithBrief } = await import("./create-project");
    const result = await createProjectWithBrief({
      // missing customerId, slug, etc.
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("VALIDATION_ERROR");
    }
  });
});

// ── 3. Admin authorization: server actions must gate on admin role ─────────

describe("Recovery: server-side admin authorization", () => {
  beforeEach(async () => {
    vi.resetModules();
  });

  it("updateProjectBrief rejects unauthenticated user", async () => {
    mockNoAuth();

    const { updateProjectBrief } = await import("./create-project");
    const result = await updateProjectBrief("proj-1", {
      title: "T",
      summary: "S",
      expectedRevision: 0,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
  });

  it("updateProjectBrief rejects non-admin user", async () => {
    mockNonAdminAuth();

    const { updateProjectBrief } = await import("./create-project");
    const result = await updateProjectBrief("proj-1", {
      title: "T",
      summary: "S",
      expectedRevision: 0,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
  });

  it("appendActivity rejects unauthenticated user", async () => {
    mockNoAuth();

    const { appendActivity } = await import("./create-project");
    const result = await appendActivity("proj-1", "actor-1", "test_event");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
  });
});

// ── 4. Stored definition read: update must use DB definition, not hardcoded ─

describe("Recovery: validateBriefForUpdate reads stored definition", () => {
  beforeEach(async () => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("fails validation when stored definition is unavailable", async () => {
    const mocks = mockServiceClient();
    // Read returns a brief with an unknown definition
    mocks.maybeSingleMock.mockResolvedValue({
      data: { revision: 0, definition_id: "brief-unknown", definition_version: 99 },
      error: null,
    });

    const { updateProjectBrief } = await import("./create-project");
    const result = await updateProjectBrief("proj-1", {
      title: "T",
      summary: "S",
      expectedRevision: 0,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("INVALID_DEFINITION");
    }
  });
});

// ── 5. Activity metadata bounds: must reject secrets/PII ───────────────────

describe("Recovery: activity metadata bounds", () => {
  it("strips forbidden keys from metadata (password, token, ssn)", async () => {
    const { buildActivityMetadata } = await import("@/lib/project-brief/action-helpers");
    const entry = buildActivityMetadata("user_action", {
      password: "secret123",
      token: "bearer xyz",
      ssn: "123-45-6789",
      safeField: "ok",
    });

    expect(entry.metadata).not.toHaveProperty("password");
    expect(entry.metadata).not.toHaveProperty("token");
    expect(entry.metadata).not.toHaveProperty("ssn");
    expect(entry.metadata).toHaveProperty("safeField", "ok");
  });

  it("rejects metadata exceeding size limit", async () => {
    const { buildActivityMetadata } = await import("@/lib/project-brief/action-helpers");
    const hugeMetadata = { data: "x".repeat(10_001) };

    expect(() => buildActivityMetadata("test", hugeMetadata)).toThrow();
  });
});

// ── 6. Path containment: project asset helpers enforce project prefix ──────

describe("Recovery: project asset path containment", () => {
  it("rejects paths outside project prefix", async () => {
    const { validateAssetPath } = await import("@/lib/project-brief/action-helpers");
    expect(validateAssetPath("proj-123", "../other-project/file.jpg")).toBe(false);
    expect(validateAssetPath("proj-123", "proj-456/file.jpg")).toBe(false);
  });

  it("accepts paths within project prefix", async () => {
    const { validateAssetPath } = await import("@/lib/project-brief/action-helpers");
    expect(validateAssetPath("proj-123", "proj-123/assets/file.jpg")).toBe(true);
    expect(validateAssetPath("proj-123", "proj-123/sub/dir/file.png")).toBe(true);
  });
});

// ── 7. createProjectBrief must run the admin gate at entry ─────────────────

describe("Recovery: createProjectBrief admin authorization", () => {
  const validInput = {
    projectId: "11111111-1111-4111-8111-111111111111",
    definitionId: "brief-v1",
    definitionVersion: 1,
    title: "Boda",
    summary: "Resumen",
  };

  beforeEach(async () => {
    vi.resetModules();
  });

  it("rejects an unauthenticated user before creating the service-role client", async () => {
    mockNoAuth();

    const { createProjectBrief } = await import("./create-project");
    const result = await createProjectBrief(validInput);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
    // The gate must run at ENTRY — the RLS-bypassing client is never created.
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user with UNAUTHORIZED", async () => {
    mockNonAdminAuth();

    const { createProjectBrief } = await import("./create-project");
    const result = await createProjectBrief(validInput);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.code).toBe("UNAUTHORIZED");
    }
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("lets an admin through the gate and creates the brief", async () => {
    mockAdminAuth();
    const mocks = mockServiceClient();

    const { createProjectBrief } = await import("./create-project");
    const result = await createProjectBrief(validInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ project_id: validInput.projectId, revision: 0 });
    }
    expect(mocks.insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: validInput.projectId,
        revision: 0,
      }),
    );
  });
});

// ── 8. createProjectWithBrief must hand the gated actor to the RPC ─────────

describe("Recovery: createProjectWithBrief RPC actor", () => {
  beforeEach(async () => {
    vi.resetModules();
    mockAdminAuth();
    mockServiceClient();
  });

  it("passes the authenticated admin user id as p_actor_user_id", async () => {
    rpc.mockResolvedValue({
      data: {
        project_id: "11111111-1111-4111-8111-111111111111",
        event_id: "22222222-2222-4222-8222-222222222222",
        slug: "test-project",
      },
      error: null,
    });

    const { createProjectWithBrief } = await import("./create-project");
    const result = await createProjectWithBrief({
      customerId: "cust-1",
      orderId: "ord-1",
      packageId: "pkg-1",
      projectMode: "legacy-template",
      templateId: "11111111-1111-4111-8111-111111111111",
      slug: "test-project",
      formAnswers: {},
      briefTitle: "Brief",
      briefSummary: "Summary",
      operationalReason: "Proyecto excepcional solicitado por operaciones",
    });

    expect(result.success).toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "create_direct_project",
      expect.objectContaining({ p_actor_user_id: "admin-user-1" }),
    );
  });

  it("returns the RPC project_id as data.projectId, not the whole RPC payload", async () => {
    const projectId = "33333333-3333-4333-8333-333333333333";
    rpc.mockResolvedValue({
      data: {
        project_id: projectId,
        event_id: "44444444-4444-4444-8444-444444444444",
        slug: "test-project",
      },
      error: null,
    });

    const { createProjectWithBrief } = await import("./create-project");
    const result = await createProjectWithBrief({
      customerId: "cust-1",
      orderId: "ord-1",
      packageId: "pkg-1",
      projectMode: "legacy-template",
      templateId: "11111111-1111-4111-8111-111111111111",
      slug: "test-project",
      formAnswers: {},
      briefTitle: "Brief",
      briefSummary: "Summary",
      operationalReason: "Proyecto excepcional solicitado por operaciones",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ projectId });
    }
  });
});
