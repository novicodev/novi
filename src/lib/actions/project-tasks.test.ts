import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateProjectTaskSchema, UpdateProjectTaskSchema } from "@/lib/project-brief/schemas";

/**
 * Slice 3 (task 3.1) + Phase 4 atomicity fix (WARNING-2): lightweight
 * admin-only project tasks.
 *
 * Spec: project-collaboration — "Lightweight Tasks".
 * - Tasks belong to a project, bounded title/description, status, timestamps,
 *   optional assignee_user_id (informational — MUST NOT grant auth).
 * - Assignee may be reassigned; the MVP has no user catalog, so the UI
 *   renders a stable short identifier for a set assignee and "Sin asignar"
 *   for null (deleted-user resolution is documented as a future
 *   user-catalog requirement, not an MVP authorization feature).
 * - Task changes append activity entries.
 *
 * Phase 4 (WARNING-2): every task write + activity insert runs in ONE
 * transaction through the `mutate_project_task` RPC (same pattern as
 * `transition_project_status`): a task can never change without its audit
 * entry, and a concurrently-deleted task fails closed (NOT_FOUND) instead of
 * returning success. The action layer is a thin gate → validate → RPC → map
 * wrapper; error mapping is a pure helper (`taskRpcErrorCode`).
 *
 * Strict TDD: RED (tests reference the RPC contract before the refactor) →
 * GREEN (actions delegate to the RPC) → triangulate (mapping cases, not-found,
 * gate-before-rpc) → refactor.
 */

// ── Mocks ──────────────────────────────────────────────────────────────────

const { createClient, createServiceRoleClient, from, getUser, rpc } = vi.hoisted(() => ({
  createClient: vi.fn(),
  createServiceRoleClient: vi.fn(),
  from: vi.fn(),
  getUser: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient, createServiceRoleClient }));

type ChainMock = ReturnType<typeof vi.fn>;
function mockTables(tables: Record<string, unknown>) {
  const chains = new Map<string, Record<string, ChainMock>>();
  for (const name of Object.keys(tables)) {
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
  createServiceRoleClient.mockReturnValue({ from, rpc });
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

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const ASSIGNEE_ID = "22222222-2222-4222-8222-222222222222";

afterEach(() => vi.clearAllMocks());

// ── Schemas ────────────────────────────────────────────────────────────────

describe("Task schemas", () => {
  it("validates a task create input with bounded title", async () => {
    const result = CreateProjectTaskSchema.safeParse({
      projectId: PROJECT_ID,
      title: "Diseñar invitación",
      description: "Maquetar",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an over-long title (bounded)", async () => {
    const result = CreateProjectTaskSchema.safeParse({
      projectId: PROJECT_ID,
      title: "x".repeat(300),
    });
    expect(result.success).toBe(false);
  });

  it("accepts an optional assignee_user_id", async () => {
    const result = CreateProjectTaskSchema.safeParse({
      projectId: PROJECT_ID,
      title: "Tarea",
      assigneeUserId: ASSIGNEE_ID,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid task status", async () => {
    const result = UpdateProjectTaskSchema.safeParse({
      title: "Tarea",
      status: "bogus",
    });
    expect(result.success).toBe(false);
  });
});

// ── taskRpcErrorCode (pure mapping helper) ─────────────────────────────────

describe("taskRpcErrorCode", () => {
  it("maps a not-found message to NOT_FOUND", async () => {
    const { taskRpcErrorCode } = await import("@/lib/project-brief/action-helpers");
    expect(taskRpcErrorCode("Task not found")).toBe("NOT_FOUND");
  });

  it("maps validation messages to VALIDATION_ERROR", async () => {
    const { taskRpcErrorCode } = await import("@/lib/project-brief/action-helpers");
    expect(taskRpcErrorCode("title is required")).toBe("VALIDATION_ERROR");
    expect(taskRpcErrorCode("Invalid task status: bogus")).toBe("VALIDATION_ERROR");
    expect(taskRpcErrorCode("description is too long")).toBe("VALIDATION_ERROR");
  });

  it("maps unknown database errors to DB_ERROR", async () => {
    const { taskRpcErrorCode } = await import("@/lib/project-brief/action-helpers");
    expect(taskRpcErrorCode("connection refused")).toBe("DB_ERROR");
  });
});

// ── Gate ───────────────────────────────────────────────────────────────────

describe("project-tasks admin gate", () => {
  beforeEach(() => vi.resetModules());

  it("rejects an unauthenticated user before any data access", async () => {
    mockNoAuth();
    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks(PROJECT_ID);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user before any fetch", async () => {
    mockNonAdminAuth();
    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks(PROJECT_ID);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("UNAUTHORIZED");
    expect(createServiceRoleClient).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user before calling the mutate RPC", async () => {
    mockNonAdminAuth();
    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({ projectId: PROJECT_ID, title: "Tarea" });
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
        { id: "t2", title: "Tarea B", status: "done", assignee_user_id: ASSIGNEE_ID },
      ],
      error: null,
    });

    const { listProjectTasks } = await import("./project-tasks");
    const result = await listProjectTasks("p1");
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toHaveLength(2);
    expect(result.data[0].title).toBe("Tarea A");
    expect(result.data[1].assignee_user_id).toBe(ASSIGNEE_ID);
  });
});

// ── createProjectTask (atomic RPC) ─────────────────────────────────────────

describe("createProjectTask", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("creates a task via the atomic mutate RPC (task + activity in one tx)", async () => {
    mockTables({});
    rpc.mockResolvedValue({ data: { task_id: "t1" }, error: null });

    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({
      projectId: PROJECT_ID,
      title: "Tarea",
      description: "Detalle",
      assigneeUserId: ASSIGNEE_ID,
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.task_id).toBe("t1");

    // The action delegates the write + activity insert to ONE RPC call and
    // passes the gated admin as the actor (never caller-supplied).
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("mutate_project_task", {
      p_project_id: PROJECT_ID,
      p_operation: "create",
      p_task_id: null,
      p_fields: {
        title: "Tarea",
        description: "Detalle",
        assignee_user_id: ASSIGNEE_ID,
      },
      p_actor_user_id: "admin-user-1",
    });
  });

  it("fails closed with DB_ERROR when the RPC errors", async () => {
    mockTables({});
    rpc.mockResolvedValue({
      data: null,
      error: { message: "db down", code: "P0001" },
    });

    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({ projectId: PROJECT_ID, title: "Tarea" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("DB_ERROR");
  });

  it("maps an RPC validation failure to VALIDATION_ERROR", async () => {
    mockTables({});
    rpc.mockResolvedValue({
      data: null,
      error: { message: "title is required", code: "P0001" },
    });

    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({ projectId: PROJECT_ID, title: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("VALIDATION_ERROR");
  });

  it("rejects an over-long title before any RPC call", async () => {
    mockTables({});
    const { createProjectTask } = await import("./project-tasks");
    const result = await createProjectTask({
      projectId: PROJECT_ID,
      title: "x".repeat(300),
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("VALIDATION_ERROR");
    expect(rpc).not.toHaveBeenCalled();
  });
});

// ── updateProjectTask (atomic RPC: reassignment + status) ──────────────────

describe("updateProjectTask", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("updates a task through the atomic RPC with a bounded fields patch", async () => {
    mockTables({});
    rpc.mockResolvedValue({ data: { task_id: "t1" }, error: null });

    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask(PROJECT_ID, "t1", {
      status: "done",
      assigneeUserId: ASSIGNEE_ID,
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.task_id).toBe("t1");

    expect(rpc).toHaveBeenCalledWith("mutate_project_task", {
      p_project_id: PROJECT_ID,
      p_operation: "update",
      p_task_id: "t1",
      p_fields: { status: "done", assignee_user_id: ASSIGNEE_ID },
      p_actor_user_id: "admin-user-1",
    });
  });

  it("unassigns a task by passing assignee_user_id null (renders unassigned)", async () => {
    mockTables({});
    rpc.mockResolvedValue({ data: { task_id: "t1" }, error: null });

    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask(PROJECT_ID, "t1", { assigneeUserId: null });
    expect(result.success).toBe(true);
    expect(rpc).toHaveBeenCalledWith(
      "mutate_project_task",
      expect.objectContaining({
        p_operation: "update",
        p_fields: { assignee_user_id: null },
      }),
    );
  });

  it("maps a not-found RPC error to NOT_FOUND", async () => {
    mockTables({});
    rpc.mockResolvedValue({
      data: null,
      error: { message: "Task not found", code: "P0001" },
    });

    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask(PROJECT_ID, "nope", { status: "done" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("NOT_FOUND");
  });

  it("rejects an empty update before any RPC call", async () => {
    mockTables({});
    const { updateProjectTask } = await import("./project-tasks");
    const result = await updateProjectTask(PROJECT_ID, "t1", {});
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("VALIDATION_ERROR");
    expect(rpc).not.toHaveBeenCalled();
  });
});

// ── deleteProjectTask (atomic RPC) ─────────────────────────────────────────

describe("deleteProjectTask", () => {
  beforeEach(() => {
    vi.resetModules();
    mockAdminAuth();
  });

  it("deletes a task through the atomic RPC (task + activity in one tx)", async () => {
    mockTables({});
    rpc.mockResolvedValue({ data: { task_id: "t1" }, error: null });

    const { deleteProjectTask } = await import("./project-tasks");
    const result = await deleteProjectTask(PROJECT_ID, "t1");
    expect(result.success).toBe(true);
    expect(rpc).toHaveBeenCalledWith("mutate_project_task", {
      p_project_id: PROJECT_ID,
      p_operation: "delete",
      p_task_id: "t1",
      p_fields: {},
      p_actor_user_id: "admin-user-1",
    });
  });

  it("maps a not-found RPC error to NOT_FOUND (concurrently-deleted task)", async () => {
    mockTables({});
    rpc.mockResolvedValue({
      data: null,
      error: { message: "Task not found", code: "P0001" },
    });

    const { deleteProjectTask } = await import("./project-tasks");
    const result = await deleteProjectTask(PROJECT_ID, "gone");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.code).toBe("NOT_FOUND");
  });
});