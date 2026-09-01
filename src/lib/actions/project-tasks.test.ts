import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Slice 3 (task 3.1) — lightweight admin-only project tasks.
 *
 * Spec: project-collaboration — "Lightweight Tasks".
 * - Tasks belong to a project, bounded title/description, status, timestamps,
 *   optional assignee_user_id (informational — MUST NOT grant auth).
 * - Assignee may be reassigned; deleted/unavailable users render unassigned.
 * - Task changes append activity entries.
 *
 * Strict TDD: RED (tests reference not-yet-existing module) → GREEN →
 * triangulate (reassign + unassigned + denial) → refactor.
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
    // list: select().eq().order().select? -> we mock select().eq().order()
    const select = vi.fn();
    const maybeSingle = vi.fn();
    const order = vi.fn();
    const eqSelect2 = vi.fn().mockReturnValue({ maybeSingle });
    const eqSelect = vi.fn().mockReturnValue({ eq: eqSelect2, order });
    const insertSingle = vi.fn();
    const insertSelect = vi.fn().mockReturnValue({ single: insertSingle });
    const insert = vi.fn().mockReturnValue({ select: insertSelect });
    const updateEq2 = vi.fn();
    const updateEq1 = vi.fn().mockReturnValue({ eq: updateEq2 });
    const update = vi.fn().mockReturnValue({ eq: updateEq1 });
    const deleteEq2 = vi.fn();
    const deleteEq1 = vi.fn().mockReturnValue({ eq: deleteEq2 });
    const deleteChain = vi.fn().mockReturnValue({ eq: deleteEq1 });
    chains.set(name, {
      select,
      maybeSingle,
      eqSelect,
      eqSelect2,
      order,
      insert,
      insertSelect,
      insertSingle,
      update,
      updateEq1,
      updateEq2,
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

describe("Task schemas", () => {
  it("validates a task create input with bounded title", async () => {
    const { CreateProjectTaskSchema } = await import("./project-tasks");
    const result = CreateProjectTaskSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      title: "Diseñar invitación",
      description: "Maquetar",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an over-long title (bounded)", async () => {
    const { CreateProjectTaskSchema } = await import("./project-tasks");
    const result = CreateProjectTaskSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      title: "x".repeat(300),
    });
    expect(result.success).toBe(false);
  });

  it("accepts an optional assignee_user_id", async () => {
    const { CreateProjectTaskSchema } = await import("./project-tasks");
    const result = CreateProjectTaskSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      title: "Tarea",
      assigneeUserId: "22222222-2222-4222-8222-222222222222",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid task status", async () => {
    const { UpdateProjectTaskSchema } = await import("./project-tasks");
    const result = UpdateProjectTaskSchema.safeParse({
      title: "Tarea",
      status: "bogus",
    });
    expect(result.success).toBe(false);
  });
});

// ── Gate ───────────────────────────────────────────────────────────────────

describe("project-tasks admin gate", () => {
  beforeEach(() => vi.resetModules());

  it("rejects an unauthenticated user before any data access", async () => {
    mockNoAuth();
    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user before any fetch", async () => {
    mockNonAdminAuth();
    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks("11111111-1111-4111-8111-111111111111");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });
});

// ── listProjectTasks ───────────────────────────────────────────────────────

describe("listProjectTasks", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("returns an empty list for a project with no tasks", async () => {
    const chains = mockTables({ project_tasks: {} });
    chains.get("project_tasks")!.order.mockResolvedValue({ data: [], error: null });

    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual([]);
    // The read is scoped to the project.
    expect(chains.get("project_tasks")!.eqSelect).toHaveBeenCalledWith("project_id", "p1");
  });

  it("returns the project tasks in creation order", async () => {
    const chains = mockTables({ project_tasks: {} });
    chains.get("project_tasks")!.order.mockResolvedValue({
      data: [
        { id: "t1", title: "Tarea A", status: "pending", assignee_user_id: null },
        { id: "t2", title: "Tarea B", status: "done", assignee_user_id: "22222222-2222-4222-8222-222222222222" },
      ],
      error: null,
    });

    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toHaveLength(2);
    expect(result.data[0].title).toBe("Tarea A");
    expect(result.data[1].assignee_user_id).toBe("22222222-2222-4222-8222-222222222222");
  });
});

// ── createProjectTask ──────────────────────────────────────────────────────

describe("createProjectTask", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("creates a task and appends an activity entry for the change", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    chains.get("project_tasks")!.insertSingle.mockResolvedValue({
      data: { id: "t1", title: "Tarea", status: "pending" },
      error: null,
    });
    chains.get("project_activity")!.insert.mockResolvedValue({
      data: { id: "a1" },
      error: null,
    });

    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({
      projectId: "11111111-1111-4111-8111-111111111111",
      title: "Tarea",
      description: "Detalle",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.task_id).toBe("t1");

    // Activity entry records project, actor, event type and bounded metadata.
    expect(chains.get("project_activity")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        project_id: "11111111-1111-4111-8111-111111111111",
        actor_user_id: "admin-user-1",
        event_type: "task_created",
        metadata: expect.objectContaining({ task_id: "t1", title: "Tarea" }),
      }),
    );
  });

  it("fails closed when the task insert fails and does NOT append activity", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    chains.get("project_tasks")!.insertSingle.mockResolvedValue({
      data: null,
      error: { message: "db down", code: "42P01" },
    });

    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({ projectId: "11111111-1111-4111-8111-111111111111", title: "Tarea" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("DB_ERROR");
    expect(chains.get("project_activity")!.insert).not.toHaveBeenCalled();
  });

  it("rejects an over-long title before any DB write", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({
      projectId: "11111111-1111-4111-8111-111111111111",
      title: "x".repeat(300),
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("VALIDATION_ERROR");
    expect(chains.get("project_tasks")!.insert).not.toHaveBeenCalled();
  });
});

// ── updateProjectTask (reassignment + status) ──────────────────────────────

describe("updateProjectTask", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("reassigns a task and records both assignment changes in activity", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    chains.get("project_tasks")!.maybeSingle.mockResolvedValue({
      data: { id: "t1", assignee_user_id: null },
      error: null,
    });
    chains.get("project_tasks")!.updateEq2.mockResolvedValue({ data: null, error: null });
    chains.get("project_activity")!.insert.mockResolvedValue({
      data: { id: "a1" },
      error: null,
    });

    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask("p1", "t1", {
      assigneeUserId: "22222222-2222-4222-8222-222222222222",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    // The activity entry records the reassignment with from/to assignee.
    expect(chains.get("project_activity")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        event_type: "task_updated",
        metadata: expect.objectContaining({
          task_id: "t1",
          assignee_from: null,
          assignee_to: "22222222-2222-4222-8222-222222222222",
        }),
      }),
    );
  });

  it("unassigns a task by setting assigneeUserId to null (renders unassigned)", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    chains.get("project_tasks")!.maybeSingle.mockResolvedValue({
      data: { id: "t1", assignee_user_id: "22222222-2222-4222-8222-222222222222" },
      error: null,
    });
    chains.get("project_tasks")!.updateEq2.mockResolvedValue({ data: null, error: null });
    chains.get("project_activity")!.insert.mockResolvedValue({
      data: { id: "a1" },
      error: null,
    });

    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask("p1", "t1", { assigneeUserId: null });
    expect(result.success).toBe(true);
    expect(chains.get("project_activity")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        event_type: "task_updated",
        metadata: expect.objectContaining({ assignee_to: null }),
      }),
    );
  });

  it("returns NOT_FOUND when the task does not exist", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    chains.get("project_tasks")!.maybeSingle.mockResolvedValue({ data: null, error: null });
    chains.get("project_tasks")!.updateEq2.mockResolvedValue({
      data: null,
      error: { message: "no rows", code: "PGRST116" },
    });

    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask("p1", "nope", { status: "done" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("NOT_FOUND");
    expect(chains.get("project_activity")!.insert).not.toHaveBeenCalled();
  });
});

// ── deleteProjectTask ──────────────────────────────────────────────────────

describe("deleteProjectTask", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("deletes a task and appends an activity entry", async () => {
    const chains = mockTables({ project_tasks: {}, project_activity: {} });
    chains.get("project_tasks")!.deleteEq2.mockResolvedValue({ error: null });
    chains.get("project_activity")!.insert.mockResolvedValue({
      data: { id: "a1" },
      error: null,
    });

    const { deleteProjectTask } = await import("./project-tasks");
    const result = await deleteProjectTask("p1", "t1");
    expect(result.success).toBe(true);
    expect(chains.get("project_tasks")!.deleteEq1).toHaveBeenCalledWith("id", "t1");
    expect(chains.get("project_activity")!.insert).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: "task_deleted", metadata: { task_id: "t1" } }),
    );
  });
});
