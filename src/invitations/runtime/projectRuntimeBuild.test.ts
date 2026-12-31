import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { xvRomanticoFixtureInput } from "../templates/xv-romantico/v1/fixtures";
import { vitralManifest } from "../templates/vitral/v1/manifest";

const { access } = vi.hoisted(() => ({ access: { extras: [] as string[] } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createServiceRoleClient: () => ({ rpc: async () => ({ data: true, error: null }) }) }));
vi.mock("@/lib/commercial/project-access", () => ({
  loadProjectCommercialAccess: async () => ({ ...resolveCommercialAccess({ projectGrants: access.extras.map((entitlement) => ({ entitlement, source: "addon" as const })) }), production: false, catalogDesignId: "vitral" }),
}));
import { resolveProjectRuntimeBuild } from "./projectRuntimeBuild";

const projectId = "11111111-1111-4111-8111-111111111111", id = (n: number) => `33333333-3333-4333-8333-${String(n).padStart(12, "0")}`;
const file = (n: number, asset_intent: string, more: Record<string, unknown> = {}) => ({
  id: id(n), project_id: projectId, storage_path: `projects/${projectId}/assets/${id(n)}.${asset_intent === "audio" ? "mp3" : "jpg"}`, mime_type: asset_intent === "audio" ? "audio/mpeg" : "image/jpeg",
  purpose: "invitation", usage_consent_at: "2026-10-14T12:00:00-05:00", asset_intent, display_order: null, approved_alt: `Foto ${n}`, audio_title: null, audio_artist: null, ...more,
});
/** As the database returns them: by use and then by order, with the ones without an order last. */
const files = [file(9, "audio", { approved_alt: null, audio_title: "Vals sintético", audio_artist: "Orquesta de prueba" }), file(3, "gallery", { display_order: 1 }), file(2, "gallery", { display_order: 4 }), file(1, "hero"), file(8, "hero")];

function project(rows: unknown[] = files) {
  const { release, variant, defaults } = vitralManifest;
  const tables: Record<string, unknown> = {
    events: { id: "e", slug: "xv-sintetico", name: "XV sintético", type: "xv", form_answers: xvRomanticoFixtureInput().correctedAnswers, runtime_revision: 1 },
    projects: { id: projectId, slug: "xv-sintetico", project_mode: "shared-runtime", catalog_design_id: "vitral", order_id: "o", orders: null, production_settings: { revision: 1, release, variant, ...defaults, heroAssetId: id(1) } },
    orders: { commercial_snapshot: { design: { id: "vitral" }, variant: { id: variant } } }, project_assets: rows,
  };
  const query = (data: unknown) => { const chain: Record<string, unknown> = { maybeSingle: async () => ({ data, error: null }), then: (done: (value: unknown) => void) => done({ data, error: null }) }; for (const step of ["select", "eq", "not", "in", "order"]) chain[step] = () => chain; return chain; };
  return { from: (table: string) => query(tables[table]) } as unknown as SupabaseClient;
}
const build = async (extras: string[], rows?: unknown[]) => { access.extras = extras; return resolveProjectRuntimeBuild(project(rows), projectId); };

describe("media of a project for its template", () => {
  it("takes the chosen cover, the gallery in the operator's order and the song", async () => {
    const result = await build(["gallery", "music"]);
    if (!result.success) throw new Error(result.error);
    const candidate = result.data.candidate as unknown as { assets: Array<{ assetId: string; role: string; alt: string }>; capabilities: { music?: unknown } };
    expect(candidate.assets.map(({ assetId, role }) => [assetId, role])).toEqual([[id(1), "hero"], [id(3), "gallery"], [id(2), "gallery"], [id(9), "audio"]]);
    expect(candidate.capabilities.music).toEqual({ payload: { title: "Vals sintético", artist: "Orquesta de prueba" }, fallback: "omit" });
    expect(result.data.sourceAssets.map((asset) => asset.id).sort()).toEqual([id(1), id(2), id(3), id(9)]);
  });
  it("ignores classified media outside the agreed extras", async () => {
    const result = await build([]);
    if (!result.success) throw new Error(result.error);
    expect(result.data.candidate.assets).toHaveLength(1);
    expect(result.data.sourceAssets.map((asset) => asset.id)).toEqual([id(1)]);
  });
  it("tells the operator which file is missing", async () => {
    expect(await build(["music"], files.slice(1))).toMatchObject({ success: false, error: expect.stringContaining("falta la canción") });
    expect(await build(["gallery"], files.filter(({ asset_intent }) => asset_intent !== "gallery"))).toMatchObject({ success: false, error: expect.stringContaining("no tiene fotos") });
  });
  it("rejects media of another project or of another type", async () => {
    for (const wrong of [file(3, "gallery", { storage_path: "projects/22222222-2222-4222-8222-222222222222/assets/a.jpg" }), file(3, "gallery", { mime_type: "audio/mpeg" })]) {
      expect(await build(["gallery"], [file(1, "hero"), wrong])).toMatchObject({ success: false, code: "VALIDATION_ERROR" });
    }
  });
});
