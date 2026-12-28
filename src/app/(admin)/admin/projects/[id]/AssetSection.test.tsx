import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/actions/project-assets", () => ({}));

import { AssetSection } from "./AssetSection";
import type { ProjectAssetRow } from "@/lib/actions/project-assets";

const photo: ProjectAssetRow = {
  id: "a1", project_id: "p1", storage_path: "projects/p1/assets/a1.jpg", filename: "ana.jpg", mime_type: "image/jpeg", byte_size: 2048,
  created_at: "2026-12-24T12:00:00Z", purpose: "invitation", usage_consent_at: "2026-12-24T12:00:00Z", asset_intent: "gallery", display_order: 1,
  approved_alt: "Ana junto a las flores", approved_caption: null, focal_point: null, crop_mode: null, audio_title: null, audio_artist: null,
};
const render = (asset: Partial<ProjectAssetRow> = {}) => renderToStaticMarkup(<AssetSection projectId="p1" initialAssets={[{ ...photo, ...asset }]} />);
const editable = (html: string) => [...html.matchAll(/name="(\w+)"/g)].map((match) => match[1]).filter((name) => !["file", "purpose", "usageConsent"].includes(name));

describe("photos in Datos y fotos", () => {
  it("shows the light copy and only the fields the invitation reads", () => {
    const html = render();
    expect(html).toContain('src="/api/admin/projects/p1/assets/a1?thumb=1"');
    expect(editable(html)).toEqual(["assetIntent", "displayOrder", "approvedAlt"]);
    expect(html).not.toContain("projects/p1/assets/a1.jpg");
    expect(html).not.toMatch(/Hero|semántica|Caption/);
  });

  it("asks for the order only in the gallery, and nothing while unassigned", () => {
    expect(editable(render({ asset_intent: "hero", display_order: null }))).toEqual(["assetIntent", "approvedAlt"]);
    expect(editable(render({ asset_intent: null, display_order: null, approved_alt: null }))).toEqual(["assetIntent"]);
  });

  it("offers no use for references, which the invitation cannot show", () => {
    expect(editable(render({ purpose: "reference", usage_consent_at: null, asset_intent: null }))).toEqual([]);
  });

  it("asks a song only for its name, and lets the operator hear it", () => {
    const html = render({ mime_type: "audio/mpeg", asset_intent: "audio", display_order: null, approved_alt: null, audio_title: "Vals sintético" });
    expect(editable(html)).toEqual(["assetIntent", "audioTitle", "audioArtist"]);
    expect(html).toContain("<audio");
  });
});
