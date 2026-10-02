import { beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createFixtureProject } from "./project-fixtures";
import { anonClient, serviceClient } from "./helpers";

let service: SupabaseClient;
let projectId: string;

beforeAll(async () => {
  service = serviceClient();
  projectId = (await createFixtureProject(service, "asset-classification")).id;
  const grant = await service.from("project_entitlement_grants").insert({ project_id: projectId, entitlement: "gallery", source: "manual-grant" });
  if (grant.error) throw grant.error;
  const music = await service.from("project_entitlement_grants").insert({ project_id: projectId, entitlement: "music", source: "manual-grant" });
  if (music.error) throw music.error;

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

  it("rejects semantic intent unless the same asset is authorized invitation media", async () => {
    const { error } = await service.from("project_assets").insert({
      project_id: projectId, storage_path: `${projectId}/assets/semantic-no-consent-${Date.now()}.jpg`, filename: "semantic.jpg",
      mime_type: "image/jpeg", byte_size: 1, purpose: "invitation", usage_consent_at: null,
      asset_intent: "hero", approved_alt: "Retrato",
    });
    expect(error?.code).toBe("23514");
    const unclassified = await service.from("project_assets").insert({
      project_id: projectId, storage_path: `${projectId}/assets/semantic-unclassified-${Date.now()}.jpg`, filename: "semantic-unclassified.jpg",
      mime_type: "image/jpeg", byte_size: 1, purpose: null, usage_consent_at: null,
      asset_intent: "hero", approved_alt: "Retrato",
    });
    expect(unclassified.error?.code).toBe("23514");
  });

  it("enforces closed intent media, singleton roles and gallery order per project", async () => {
    const key = Date.now();
    const insert = async (suffix: string, values: Record<string, unknown>) => service
      .from("project_assets")
      .insert({
        project_id: projectId, storage_path: `${projectId}/assets/semantic-${key}-${suffix}.jpg`, filename: `${suffix}.jpg`,
        mime_type: "image/jpeg", byte_size: 1, purpose: "invitation", usage_consent_at: new Date().toISOString(),
        ...values,
      })
      .select("id")
      .single();

    const firstHero = await insert("hero-1", { asset_intent: "hero", approved_alt: "Retrato" });
    expect(firstHero.error).toBeNull();
    const duplicateHero = await insert("hero-2", { asset_intent: "hero", approved_alt: "Otro retrato" });
    expect(duplicateHero.error?.code).toBe("23505");
    const gallery = await insert("gallery-1", { asset_intent: "gallery", display_order: 0, approved_alt: "Flores" });
    expect(gallery.error).toBeNull();
    const duplicateGalleryOrder = await insert("gallery-2", { asset_intent: "gallery", display_order: 0, approved_alt: "Mesa" });
    expect(duplicateGalleryOrder.error?.code).toBe("23505");
    const incompatible = await insert("audio-as-image", { asset_intent: "audio", audio_title: "Vals" });
    expect(incompatible.error?.code).toBe("23514");
    const filenameCopy = await insert("filename-copy", { asset_intent: "gallery", display_order: 1, approved_alt: "flores.jpg" });
    expect(filenameCopy.error?.code).toBe("23514");

    await service.from("project_assets").delete().in("id", [firstHero.data?.id, gallery.data?.id].filter(Boolean));
  });

  it("keeps project asset intent rows inaccessible to anonymous callers", async () => {
    const { data, error } = await anonClient().from("project_assets").select("id, asset_intent").limit(1);
    expect(data).toBeNull();
    expect(error?.code).toBe("42501");
  });
});
