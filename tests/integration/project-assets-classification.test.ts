import { beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceClient } from "./helpers";

let service: SupabaseClient;
let projectId: string;

beforeAll(async () => {
  service = serviceClient();
  const { data, error } = await service.from("projects").select("id").limit(1).single();
  if (error || !data) throw new Error("Missing project fixture");
  projectId = data.id;
});

describe("project asset classification constraints", () => {
  it("rejects invitation purpose without consent", async () => {
    const { error } = await service.from("project_assets").insert({
      project_id: projectId, storage_path: `${projectId}/assets/no-consent.jpg`, filename: "no-consent.jpg",
      mime_type: "image/jpeg", byte_size: 1, purpose: "invitation", usage_consent_at: null,
    });
    expect(error?.code).toBe("23514");
  });

  it("accepts a reference without treating it as authorized", async () => {
    const path = `${projectId}/assets/reference-${Date.now()}.jpg`;
    const { data, error } = await service.from("project_assets").insert({
      project_id: projectId, storage_path: path, filename: "reference.jpg",
      mime_type: "image/jpeg", byte_size: 1, purpose: "reference", usage_consent_at: null,
    }).select("id, purpose, usage_consent_at").single();
    expect(error).toBeNull();
    expect(data).toMatchObject({ purpose: "reference", usage_consent_at: null });
    if (data) await service.from("project_assets").delete().eq("id", data.id);
  });
});
