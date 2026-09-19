import { describe, expect, it, vi } from "vitest";
import { publishSharedRuntimeAssets, RUNTIME_ASSETS_BUCKET } from "./publishAssets";
import type { SharedRuntimeDraftDocument } from "./types";

const sourceId = "550e8400-e29b-41d4-a716-446655440000";

function draft(): SharedRuntimeDraftDocument {
  return {
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "event-form-answers", sourceRevision: 1, capturedAt: "2026-09-17T12:00:00-05:00",
      sources: { facts: { fingerprint: "a".repeat(64) }, brief: { revision: 0, fingerprint: "b".repeat(64) }, assets: { count: 1, fingerprint: "c".repeat(64) } },
    },
    facts: { event: { slug: "ana-xv", name: "XV de Ana", type: "xv", startsAt: "2026-10-03T19:00:00-05:00", timeZone: "America/Bogota", venue: { name: "La Mansión", address: "Santa Elena" } } },
    content: { hero: { title: "XV", protagonist: "Ana" }, invitation: { paragraphs: [] }, details: [] },
    capabilities: [],
    designPreferences: { mood: "celebratory", density: "airy", motion: "subtle" },
    resolvedDesignPlan: { key: "celebration-portrait", revision: 1 },
    layoutKey: "portrait-ceremony",
    variants: { hero: "framed-portrait", details: "stacked-cards", rsvp: "inline" },
    themeTokens: { colorPalette: "ivory-gold", typography: "serif-sans" },
    assets: [{ assetId: sourceId, role: "hero", alt: "Ana" }],
  };
}

describe("publishSharedRuntimeAssets", () => {
  it("copies an authorized source to an opaque public path without leaking its reference", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const published = await publishSharedRuntimeAssets(draft(), [{ id: sourceId, storage_path: "projects/private/ana.png", mime_type: "image/png" }], {
      download: vi.fn().mockResolvedValue({ data: new Blob(["image"]), error: null }),
      upload,
      remove: vi.fn().mockResolvedValue(undefined),
    });

    expect(upload).toHaveBeenCalledWith(RUNTIME_ASSETS_BUCKET, expect.stringMatching(/^runtime\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.png$/), expect.any(Blob), { contentType: "image/png" });
    expect(JSON.stringify(published)).not.toContain(sourceId);
    expect(JSON.stringify(published)).not.toContain("projects/private");
  });

  it("removes every newly copied object when a later copy fails", async () => {
    const twoAssets = draft();
    twoAssets.assets.push({ assetId: "660e8400-e29b-41d4-a716-446655440000", role: "gallery", alt: "Flores" });
    const remove = vi.fn().mockResolvedValue(undefined);
    const upload = vi.fn().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: new Error("write failed") });

    await expect(publishSharedRuntimeAssets(twoAssets, [
      { id: sourceId, storage_path: "projects/private/ana.png", mime_type: "image/png" },
      { id: "660e8400-e29b-41d4-a716-446655440000", storage_path: "projects/private/flowers.webp", mime_type: "image/webp" },
    ], {
      download: vi.fn().mockResolvedValue({ data: new Blob(["image"]), error: null }), upload, remove,
    })).rejects.toThrow("write failed");

    expect(remove).toHaveBeenCalledWith(RUNTIME_ASSETS_BUCKET, [expect.stringMatching(/^runtime\//)]);
  });
});
