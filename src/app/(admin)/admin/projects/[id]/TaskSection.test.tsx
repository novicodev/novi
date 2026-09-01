import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TaskSection, assigneeLabel } from "./TaskSection";
import type { ProjectTaskRow } from "@/lib/actions/project-tasks";

/**
 * Phase 4 (verify WARNING-1): assignee rendering MVP interpretation.
 *
 * The MVP has NO user catalog (auth.users is not exposed to the API), so the
 * UI cannot resolve display names or detect deleted users. The honest
 * rendering is: "Sin asignar" for a null assignee, and a stable SHORT
 * identifier (first 8 chars) for a set one — never the raw full uuid. This
 * satisfies the spec's observable behavior for unassigned tasks and
 * documents deleted-user resolution as a future user-catalog requirement
 * (ADR-0009), matching the fixed comment in project-tasks.ts.
 *
 * Repo UI pattern (config.yaml): no DOM layer — renderToStaticMarkup +
 * pure helper, matching requests-ui.test.tsx / project-correction.test.tsx.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const ASSIGNEE_ID = "22222222-2222-4222-8222-222222222222";

function task(overrides: Partial<ProjectTaskRow> = {}): ProjectTaskRow {
  return {
    id: "t1",
    project_id: "11111111-1111-4111-8111-111111111111",
    title: "Diseñar invitación",
    description: null,
    status: "pending",
    assignee_user_id: null,
    created_at: "2026-09-01T10:00:00Z",
    updated_at: "2026-09-01T10:00:00Z",
    ...overrides,
  };
}

describe("assigneeLabel (pure)", () => {
  it("renders 'Sin asignar' for a null assignee", () => {
    expect(assigneeLabel(null)).toBe("Sin asignar");
  });

  it("renders a stable SHORT identifier for a set assignee (never the raw uuid)", () => {
    expect(assigneeLabel(ASSIGNEE_ID)).toBe("Responsable: 22222222");
    expect(assigneeLabel(ASSIGNEE_ID)).not.toContain(ASSIGNEE_ID);
  });
});

describe("TaskSection assignee rendering", () => {
  it("renders 'Sin asignar' for an unassigned task", () => {
    const html = renderToStaticMarkup(
      <TaskSection projectId="p1" initialTasks={[task()]} initialAssignees={[]} />,
    );
    expect(html).toContain("Sin asignar");
  });

  it("renders the short id for an assigned task and never the raw full uuid", () => {
    const html = renderToStaticMarkup(
      <TaskSection
        projectId="p1"
        initialTasks={[task({ assignee_user_id: ASSIGNEE_ID })]}
        initialAssignees={[ASSIGNEE_ID]}
      />,
    );
    expect(html).toContain(">Responsable: 22222222<");
    // The visible label is the short id — never the full raw uuid as text.
    // (The full uuid may still appear in invisible option value= attributes,
    // which are required for form submission.)
    expect(html).not.toContain(">Responsable: 22222222-2222-4222-8222-222222222222<");
  });
});