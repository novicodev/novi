import { describe, expect, it, vi } from "vitest";
import { publishSharedRuntimeSnapshot } from "./publishOperation";
import type { SharedRuntimeDraftDocument } from "./types";

const sourceId = "550e8400-e29b-41d4-a716-446655440000";

function draft(): SharedRuntimeDraftDocument {
  return {
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "approved-runtime-brief", sourceRevision: 1, capturedAt: "2026-09-18T12:00:00-05:00",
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

describe("publishSharedRuntimeSnapshot", () => {
  it("persists draft and public snapshot at one commit point", async () => {
    const persist = vi.fn().mockResolvedValue({ error: null });
    const result = await publishSharedRuntimeSnapshot({
      draft: draft(),
      sources: [{ id: sourceId, storage_path: "private/ana.png", mime_type: "image/png" }],
      storage: { download: vi.fn().mockResolvedValue({ data: new Blob(["image"]), error: null }), upload: vi.fn().mockResolvedValue({ error: null }), remove: vi.fn().mockResolvedValue(undefined) },
      persist,
    });
    expect(persist).toHaveBeenCalledWith(
      expect.objectContaining({ assets: [expect.objectContaining({ assetId: sourceId })] }),
      expect.objectContaining({ assets: [expect.objectContaining({ path: expect.stringMatching(/^runtime\//) })] }),
    );
    expect(result.assets[0]).not.toHaveProperty("assetId");
  });

  it("removes copied media when the database commit fails", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    await expect(publishSharedRuntimeSnapshot({
      draft: draft(),
      sources: [{ id: sourceId, storage_path: "private/ana.png", mime_type: "image/png" }],
      storage: { download: vi.fn().mockResolvedValue({ data: new Blob(["image"]), error: null }), upload: vi.fn().mockResolvedValue({ error: null }), remove },
      persist: vi.fn().mockResolvedValue({ error: new Error("database unavailable") }),
    })).rejects.toThrow("database unavailable");
    expect(remove).toHaveBeenCalledWith("runtime-assets", [expect.stringMatching(/^runtime\//)]);
  });
});
