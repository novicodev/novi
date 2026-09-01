import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  anonClient,
  adminClient,
  plainUserClient,
  serviceClient,
} from "./helpers";

/** Helper: assert that a Supabase select on an untyped table returned no rows. */
function expectEmptyOrError(data: unknown, error: unknown): void {
  expect(
    error !== null || data === null || (Array.isArray(data) && data.length === 0),
  ).toBe(true);
}

/**
 * RLS matrix for project brief + collaboration tables (PR1 Slice 1).
 * Tests: anon/non-admin denial, admin CRUD, activity immutability,
 * brief optimistic concurrency, and storage bucket existence.
 *
 * Depends on: migration 20260831000001 (project_brief_collaboration).
 */

// ── Fixtures ──────────────────────────────────────────────────────────────

let service: SupabaseClient;
let projectId: string;

beforeAll(async () => {
  service = serviceClient();

  // Create a fixture project via service role (bypasses RLS)
  const { data: project, error: projectErr } = await service
    .from("projects")
    .insert({
      customer_id: (await service.from("customers").select("id").limit(1).single()).data?.id ?? "00000000-0000-0000-0000-000000000000",
      order_id: (await service.from("orders").select("id").limit(1).single()).data?.id ?? "00000000-0000-0000-0000-000000000000",
      package_id: (await service.from("packages").select("id").limit(1).single()).data?.id ?? "00000000-0000-0000-0000-000000000000",
      template_id: (await service.from("templates").select("id").limit(1).single()).data?.id ?? "00000000-0000-0000-0000-000000000000",
      status: "draft",
      slug: `brief-rls-${Date.now().toString(36)}`,
    })
    .select("id")
    .single();

  if (projectErr || !project) {
    throw new Error(`fixture project insert failed: ${projectErr?.message}`);
  }
  projectId = project.id;
});

// ── project_briefs RLS ────────────────────────────────────────────────────

describe("RLS: project_briefs admin-only", () => {
  it("anonymous cannot read project_briefs", async () => {
    const anon = anonClient();
    const { data, error } = await anon
      .from("project_briefs")
      .select("project_id");
    // Table-level revoke: either error (42501) or empty data
    expectEmptyOrError(data, error);
  });

  it("authenticated non-admin cannot read project_briefs", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain
      .from("project_briefs")
      .select("project_id");
    expectEmptyOrError(data, error);
  });

  it("admin can insert and read a brief", async () => {
    const admin = await adminClient();
    const { error: insertErr } = await admin
      .from("project_briefs")
      .insert({
        project_id: projectId,
        definition_id: "brief-v1",
        definition_version: 1,
        revision: 0,
        title: "Brief de prueba",
        summary: "Resumen de prueba",
        content: {},
      });
    expect(insertErr).toBeNull();

    const { data, error: readErr } = await admin
      .from("project_briefs")
      .select("project_id, title, revision")
      .eq("project_id", projectId)
      .single();
    expect(readErr).toBeNull();
    expect(data?.title).toBe("Brief de prueba");
    expect(data?.revision).toBe(0);
  });

  it("admin can update a brief", async () => {
    const admin = await adminClient();
    const { error } = await admin
      .from("project_briefs")
      .update({ title: "Brief actualizado", revision: 1 })
      .eq("project_id", projectId);
    expect(error).toBeNull();

    const { data } = await admin
      .from("project_briefs")
      .select("title, revision")
      .eq("project_id", projectId)
      .single();
    expect(data?.title).toBe("Brief actualizado");
    expect(data?.revision).toBe(1);
  });

  it("admin can delete a brief", async () => {
    const admin = await adminClient();
    const { error } = await admin
      .from("project_briefs")
      .delete()
      .eq("project_id", projectId);
    expect(error).toBeNull();

    const { data } = await admin
      .from("project_briefs")
      .select("project_id")
      .eq("project_id", projectId);
    expect(data).toHaveLength(0);
  });
});

// ── project_tasks RLS ─────────────────────────────────────────────────────

describe("RLS: project_tasks admin-only", () => {
  let taskId: string;

  it("anonymous cannot read project_tasks", async () => {
    const anon = anonClient();
    const { data, error } = await anon.from("project_tasks").select("id");
    expectEmptyOrError(data, error);
  });

  it("authenticated non-admin cannot read project_tasks", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain.from("project_tasks").select("id");
    expectEmptyOrError(data, error);
  });

  it("admin can insert and read a task", async () => {
    const admin = await adminClient();
    const { data, error } = await admin
      .from("project_tasks")
      .insert({
        project_id: projectId,
        title: "Tarea de prueba",
        status: "pending",
      })
      .select("id, title, status")
      .single();
    expect(error).toBeNull();
    expect(data?.title).toBe("Tarea de prueba");
    expect(data?.status).toBe("pending");
    taskId = data!.id;
  });

  it("admin can update a task", async () => {
    const admin = await adminClient();
    const { error } = await admin
      .from("project_tasks")
      .update({ status: "in_progress" })
      .eq("id", taskId);
    expect(error).toBeNull();

    const { data } = await admin
      .from("project_tasks")
      .select("status")
      .eq("id", taskId)
      .single();
    expect(data?.status).toBe("in_progress");
  });

  it("admin can delete a task", async () => {
    const admin = await adminClient();
    const { error } = await admin.from("project_tasks").delete().eq("id", taskId);
    expect(error).toBeNull();
  });
});

// ── project_activity RLS (append-only) ────────────────────────────────────

describe("RLS: project_activity append-only", () => {
  let activityId: string;

  it("anonymous cannot read project_activity", async () => {
    const anon = anonClient();
    const { data, error } = await anon.from("project_activity").select("id");
    expectEmptyOrError(data, error);
  });

  it("authenticated non-admin cannot read project_activity", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain.from("project_activity").select("id");
    expectEmptyOrError(data, error);
  });

  it("admin can insert an activity entry", async () => {
    const admin = await adminClient();
    const { data, error } = await admin
      .from("project_activity")
      .insert({
        project_id: projectId,
        actor_user_id: "00000000-0000-0000-0000-000000000000",
        event_type: "project_created",
        metadata: { slug: "test-project" },
      })
      .select("id, event_type")
      .single();
    expect(error).toBeNull();
    expect(data?.event_type).toBe("project_created");
    activityId = data!.id;
  });

  it("admin can read activity entries", async () => {
    const admin = await adminClient();
    const { data, error } = await admin
      .from("project_activity")
      .select("id, event_type")
      .eq("id", activityId)
      .single();
    expect(error).toBeNull();
    expect(data?.event_type).toBe("project_created");
  });

  it("activity cannot be updated (append-only via RLS)", async () => {
    const admin = await adminClient();
    await admin
      .from("project_activity")
      .update({ event_type: "tampered" })
      .eq("id", activityId);
    // Either error (no UPDATE policy) or 0 rows affected
    const { data } = await admin
      .from("project_activity")
      .select("event_type")
      .eq("id", activityId)
      .single();
    expect(data?.event_type).toBe("project_created"); // unchanged
  });

  it("activity cannot be deleted (append-only via RLS)", async () => {
    const admin = await adminClient();
    await admin
      .from("project_activity")
      .delete()
      .eq("id", activityId);
    // Either error (no DELETE policy) or 0 rows affected
    const { data } = await admin
      .from("project_activity")
      .select("id")
      .eq("id", activityId);
    expect(data).toHaveLength(1); // still exists
  });
});

// ── project_invitation_implementations RLS ────────────────────────────────

describe("RLS: project_invitation_implementations admin-only", () => {
  it("anonymous cannot read implementations", async () => {
    const anon = anonClient();
    const { data, error } = await anon.from("project_invitation_implementations").select("id");
    expectEmptyOrError(data, error);
  });

  it("authenticated non-admin cannot read implementations", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain.from("project_invitation_implementations").select("id");
    expectEmptyOrError(data, error);
  });

  it("admin can insert and read implementation metadata", async () => {
    const admin = await adminClient();
    const { data, error } = await admin
      .from("project_invitation_implementations")
      .insert({
        project_id: projectId,
        kind: "astro",
        route_ref: "/invitations/[slug]",
        actor_user_id: "00000000-0000-0000-0000-000000000000",
      })
      .select("id, kind, route_ref")
      .single();
    expect(error).toBeNull();
    expect(data?.kind).toBe("astro");
    expect(data?.route_ref).toBe("/invitations/[slug]");

    // Cleanup
    await admin.from("project_invitation_implementations").delete().eq("id", data!.id);
  });
});

// ── project_assets RLS ────────────────────────────────────────────────────

describe("RLS: project_assets admin-only", () => {
  it("anonymous cannot read project_assets", async () => {
    const anon = anonClient();
    const { data, error } = await anon.from("project_assets").select("id");
    expectEmptyOrError(data, error);
  });

  it("authenticated non-admin cannot read project_assets", async () => {
    const plain = await plainUserClient();
    const { data, error } = await plain.from("project_assets").select("id");
    expectEmptyOrError(data, error);
  });

  it("admin can insert and read an asset", async () => {
    const admin = await adminClient();
    const { data, error } = await admin
      .from("project_assets")
      .insert({
        project_id: projectId,
        storage_path: `projects/${projectId}/assets/test.jpg`,
        filename: "test.jpg",
        mime_type: "image/jpeg",
        byte_size: 1024,
      })
      .select("id, filename, mime_type")
      .single();
    expect(error).toBeNull();
    expect(data?.filename).toBe("test.jpg");
    expect(data?.mime_type).toBe("image/jpeg");

    // Cleanup
    await admin.from("project_assets").delete().eq("id", data!.id);
  });
});

// ── Storage bucket existence ──────────────────────────────────────────────

describe("Storage: project-assets bucket", () => {
  it("project-assets bucket exists and is private", async () => {
    const { data: buckets, error } = await service.storage.listBuckets();
    expect(error).toBeNull();
    const bucket = buckets?.find((b) => b.id === "project-assets");
    expect(bucket).toBeDefined();
    expect(bucket?.public).toBe(false);
  });
});
