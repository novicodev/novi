import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { AuthoredRuntimeDraft } from "./authoredConfig";
import { lightPhoto } from "./lightPhoto";
import { publishInvitationConfigV1Assets, publishSharedRuntimeAssets, RUNTIME_ASSETS_BUCKET } from "./publishAssets";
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

describe("publishInvitationConfigV1Assets", () => {
  const id = (n: number) => `550e8400-e29b-41d4-a716-44665544000${n}`;
  const publish = async (implementationKey: string, heroType = "image/png") => {
    const upload = vi.fn().mockResolvedValue({ error: null }), lighten = vi.fn(async () => new Blob(["light"]));
    const document = { release: { implementationKey, version: 1 }, assets: [{ assetId: id(1), role: "hero", alt: "Ana" }, { assetId: id(2), role: "gallery", alt: "Flores" }, { assetId: id(3), role: "audio", alt: "Vals" }] } as unknown as AuthoredRuntimeDraft;
    const published = await publishInvitationConfigV1Assets(document, [
      { id: id(1), storage_path: "a.png", mime_type: heroType }, { id: id(2), storage_path: "b.jpg", mime_type: "image/jpeg" }, { id: id(3), storage_path: "c.mp3", mime_type: "audio/mpeg" },
    ], { download: vi.fn().mockResolvedValue({ data: new Blob(["original"]), error: null }), upload, remove: vi.fn() }, lighten);
    return { published, lighten, types: upload.mock.calls.map((call) => call[3].contentType), extensions: published.assets.map(({ path }) => path.split(".").pop()) };
  };
  it("copies the song as it is and a light version of the main photo and of the gallery", async () => {
    const { lighten, types, extensions, published } = await publish("vitral");
    expect(lighten.mock.calls.map((call) => (call as unknown[])[1])).toEqual(["hero", "gallery"]);
    expect(types).toEqual(["image/webp", "image/webp", "audio/mpeg"]);
    expect(extensions).toEqual(["webp", "webp", "mp3"]);
    expect(JSON.stringify(published)).not.toContain("assetId");
  });
  it("does not stop a main photo that moves", async () => {
    expect((await publish("vitral", "image/gif")).extensions).toEqual(["gif", "webp", "mp3"]);
  });
  it("keeps the exact files of historical Shared snapshots", async () => {
    const { lighten, extensions } = await publish("shared-runtime");
    expect(lighten).not.toHaveBeenCalled();
    expect(extensions).toEqual(["png", "jpg", "mp3"]);
  });
  it("turns, reduces and cleans a photo of a phone", async () => {
    const phone = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: "#c86" } }).withExif({ IFD3: { GPSLatitudeRef: "N" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const meta = await sharp(await (await lightPhoto(new Blob([new Uint8Array(phone)]), "gallery")).arrayBuffer()).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 1200, height: 1600 });
    expect([meta.exif, meta.orientation]).toEqual([undefined, undefined]);
  });
  it("keeps the main photo sharp in an upright frame, however it was taken", async () => {
    const size = async (width: number, height: number) => {
      const photo = await sharp({ create: { width, height, channels: 3, background: "#c86" } }).jpeg().toBuffer();
      const { width: w, height: h } = await sharp(await (await lightPhoto(new Blob([new Uint8Array(photo)]), "hero")).arrayBuffer()).metadata();
      return [w, h];
    };
    expect(await size(3000, 4000)).toEqual([1200, 1600]);
    expect(await size(4200, 2800)).toEqual([2400, 1600]);
    expect(await size(900, 1200)).toEqual([900, 1200]);
  });
});
