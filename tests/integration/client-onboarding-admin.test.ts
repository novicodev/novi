import { describe, it, expect } from "vitest";
import { anonClient, plainUserClient, serviceClient } from "./helpers";

/**
 * 072-client-onboarding 4.2 RED→GREEN: admin V2/legacy-empty + RLS regressions.
 * - Admin reads V2 brief created via client onboarding
 * - Legacy project without brief renders empty (no backfill)
 * - Workspace RLS fail-closed preserved (anon/plain denied, admin/service ok)
 * - Collaboration (tasks/activity) unaffected by client onboarding
 */
describe("client onboarding admin + RLS regressions", () => {
  it("admin reads V2 brief; legacy project shows empty brief state", async () => {
    const service = serviceClient();
    const anon = anonClient();

    // Create a V2 project via client RPC (requires valid package/template)
    const { data: pkg } = await service.from("packages").select("id").limit(1).maybeSingle();
    const { data: tmpl } = await service.from("templates").select("id").limit(1).maybeSingle();
    expect(pkg?.id).toBeDefined();
    expect(tmpl?.id).toBeDefined();
    const { data: junc } = await service
      .from("package_templates")
      .select("package_id")
      .eq("package_id", pkg!.id)
      .limit(1)
      .maybeSingle();
    if (!junc) await service.from("package_templates").insert({ package_id: pkg!.id, template_id: tmpl!.id });

    const projectId = crypto.randomUUID();
    const hash = `admin-v2-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const { error: rpcErr, data: rpcData } = await service.rpc("create_client_project", {
      p_project_id: projectId,
      p_customer_name: "Admin V2 Client",
      p_customer_email: "admin-v2@novi.test",
      p_customer_phone: null,
      p_package_id: pkg!.id,
      p_template_id: tmpl!.id,
      p_form_answers: { type: "otro", celebrant: "X", date: "2030-01-01" },
      p_brief_definition_id: "brief-v2",
      p_brief_definition_version: 2,
      p_brief_content: { title: "V2 Título", summary: "V2 summary para admin", visualPreferences: ["minimalista"] },
      p_asset_paths: [],
      p_idempotency_hash: hash,
    } as never);
    expect(rpcErr).toBeNull();
    expect((rpcData as { project_id: string }).project_id).toBe(projectId);

    // Admin (service bypass) can read the brief V2 row
    const { data: brief, error: briefErr } = await service
      .from("project_briefs")
      .select("project_id, definition_id, definition_version, title, summary, content")
      .eq("project_id", projectId)
      .maybeSingle();
    expect(briefErr).toBeNull();
    expect(brief?.definition_id).toBe("brief-v2");
    expect(brief?.definition_version).toBe(2);
    expect(brief?.title).toBe("V2 Título");

    // Legacy project: create a legacy row directly without brief (simulate pre-change)
    const legacyProjectId = crypto.randomUUID();
    await service.from("projects").insert({ id: legacyProjectId, slug: `legacy-${Date.now()}`, status: "draft" } as never);
    const { data: legacyBrief } = await service
      .from("project_briefs")
      .select("project_id")
      .eq("project_id", legacyProjectId)
      .maybeSingle();
    expect(legacyBrief).toBeNull();

    // RLS deny: anon cannot read project_briefs nor projects
    const { data: anonBriefRows } = await anon.from("project_briefs").select("project_id").eq("project_id", projectId).limit(1);
    expect(anonBriefRows?.length ?? 0).toBe(0);
    const { data: anonProjects } = await anon.from("projects").select("id").eq("id", projectId).limit(1);
    expect(anonProjects?.length ?? 0).toBe(0);

    // Invitation paths unchanged: bucket project-assets stays private/admin-only
    const { data: anonStorage } = await anon.storage.from("project-assets").list("", { limit: 1 });
    // anon list should fail or be empty due to private bucket
    expect(Array.isArray(anonStorage) ? anonStorage.length : 0).toBe(0);
  });

  it("anon and plain have no workspace writes; admin task collaboration unaffected", async () => {
    const service = serviceClient();
    const anon = anonClient();
    const plain = await plainUserClient();

    const { data: project } = await service.from("projects").select("id").limit(1).maybeSingle();
    expect(project?.id).toBeDefined();
    const pid = project!.id as string;

    for (const client of [anon, plain]) {
      const { error } = await client.from("project_tasks").insert({ project_id: pid, title: "x" } as never);
      expect(error).not.toBeNull();
    }
    // Service can insert task (admin collaboration path still works)
    const { data: task, error: taskErr } = await service
      .from("project_tasks")
      .insert({ project_id: pid, title: `task-${Date.now()}` } as never)
      .select("id")
      .maybeSingle();
    expect(taskErr).toBeNull();
    expect(task?.id).toBeDefined();
    if (task?.id) await service.from("project_tasks").delete().eq("id", task.id);
  });

  it("V2 and V1 brief separation: project_briefs.content never mirrors into events.form_answers", async () => {
    const service = serviceClient();
    const { data: event } = await service.from("events").select("id, form_answers").limit(1).maybeSingle();
    if (!event?.id) return; // no fixture — skip
    const fa = event.form_answers as Record<string, unknown> | null;
    // form_answers must not contain V2 palette/typography keys (brief-owned)
    expect(fa?.palette).toBeUndefined();
    expect(fa?.typography).toBeUndefined();
  });
});
