import "server-only";

import { resolveProjectRuntimeBuild } from "@/invitations/runtime/projectRuntimeBuild";
import { defaultProductionSettings, PrivateProductionSettingsSchema } from "@/invitations/runtime/productionSettings";
import { productionTemplateForDesign } from "@/invitations/templates/registry";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { isSimpleProductionEnabled } from "./flag";
import { persistDraft } from "./saveDraft";

const HERO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Saves the draft without an operator (#408): when the client finishes the form
 * and when their data is corrected. It never publishes and never throws: on any
 * problem the order keeps the manual controls of the Diseño tab.
 */
export async function saveAutomaticDraft(projectId: string): Promise<void> {
  try {
    const problem = await prepareDraft(projectId);
    if (problem) console.warn("automatic_draft skipped", { projectId, problem });
  } catch (error) {
    console.error("automatic_draft failed", { projectId, error: error instanceof Error ? error.message : "unknown" });
  }
}

async function prepareDraft(projectId: string): Promise<string | null> {
  if (!isSimpleProductionEnabled()) return "disabled";
  const service = createServiceRoleClient();
  const { data: project, error } = await service.from("projects")
    .select("status, catalog_design_id, production_settings, orders(commercial_snapshot)").eq("id", projectId).maybeSingle();
  if (error || !project) return error?.message ?? "project not found";
  // `draft`: the client is still filling in the form.
  if (project.status === "draft") return "form not finished";
  const template = productionTemplateForDesign(project.catalog_design_id ?? "");
  if (!template) return "design without template";

  const stored = project.production_settings == null ? null : PrivateProductionSettingsSchema.safeParse(project.production_settings);
  if (stored && !stored.success) return "invalid settings";
  const order = project.orders as { commercial_snapshot?: { variant?: { id?: string } | null; delivery?: { destination?: string } } } | null;
  if (order?.commercial_snapshot?.delivery?.destination === "astro") return "delivered with Astro";
  // Only the variant agreed in the order is assumed; otherwise the operator confirms it.
  if (!stored && order?.commercial_snapshot?.variant?.id !== template.production.variant) return "variant not agreed";

  const current = stored?.data ?? null;
  const settings = current ?? defaultProductionSettings(template);
  let heroAssetId = settings.heroAssetId;
  // A saved choice stands, including "no photo", unless the client removed that photo.
  if (template.production.heroPhoto && (!current || heroAssetId)) {
    const heroes = await service.from("project_assets").select("id").eq("project_id", projectId)
      .eq("purpose", "invitation").eq("asset_intent", "hero").not("usage_consent_at", "is", null)
      .in("mime_type", HERO_MIME_TYPES).order("created_at");
    if (heroes.error) return heroes.error.message;
    if (!heroes.data.some((asset) => asset.id === heroAssetId)) heroAssetId = heroes.data[0]?.id ?? null;
  }

  if (!current || heroAssetId !== current.heroAssetId) {
    const next = { ...settings, heroAssetId, heroFocalPoint: "center", revision: (current?.revision ?? 0) + 1 };
    // The database trigger checks the revision, the release and who owns the photo.
    const saved = await service.from("projects").update({ production_settings: next }).eq("id", projectId);
    if (saved.error) return saved.error.message;
    await service.from("project_activity").insert({ project_id: projectId, actor_kind: "system", event_type: "production_settings_confirmed",
      metadata: { source: "automatic_draft", revision: next.revision, release: next.release, variant: next.variant } });
  }

  const built = await resolveProjectRuntimeBuild(service, projectId);
  if (!built.success) return built.error;
  const draft = await persistDraft(service, projectId, built.data);
  return draft.success ? null : draft.error;
}
