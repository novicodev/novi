import { randomUUID } from "crypto";
import { isLightened, lightPhoto } from "./lightPhoto";
import type { SharedRuntimeDraftDocument, SharedRuntimePublishedDocument } from "./types";
import type {
  AuthoredRuntimeDraft,
  AuthoredRuntimePublished,
} from "./authoredConfig";

export const RUNTIME_ASSETS_BUCKET = "runtime-assets" as const;

export type RuntimeSourceAsset = {
  id: string;
  storage_path: string;
  mime_type: string;
};

export type RuntimeStorageAdapter = {
  download: (bucket: string, path: string) => Promise<{ data: Blob | null; error: Error | null }>;
  upload: (bucket: string, path: string, data: Blob, options: { contentType: string }) => Promise<{ error: Error | null }>;
  remove: (bucket: string, paths: string[]) => Promise<void>;
};

function extensionForMimeType(mimeType: string): string | null {
  return ({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
    "audio/ogg": "ogg",
  } as Record<string, string | undefined>)[mimeType] ?? null;
}

export async function publishSharedRuntimeAssets(
  draft: SharedRuntimeDraftDocument,
  sources: RuntimeSourceAsset[],
  storage: RuntimeStorageAdapter,
): Promise<SharedRuntimePublishedDocument> {
  const sourceById = new Map(sources.map((asset) => [asset.id, asset]));
  const copiedPaths: string[] = [];

  try {
    const assets = [];
    for (const reference of draft.assets) {
      const source = sourceById.get(reference.assetId);
      const extension = source ? extensionForMimeType(source.mime_type) : null;
      if (!source || !extension) throw new Error("Invalid authorized runtime asset");

      const { data, error: downloadError } = await storage.download("project-assets", source.storage_path);
      if (downloadError || !data) throw downloadError ?? new Error("Runtime asset source is missing");

      const path = `runtime/${randomUUID()}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await storage.upload(RUNTIME_ASSETS_BUCKET, path, data, {
        contentType: source.mime_type,
      });
      if (uploadError) throw uploadError;
      copiedPaths.push(path);
      assets.push({ path, role: reference.role, alt: reference.alt });
    }
    return { ...draft, assets };
  } catch (error) {
    if (copiedPaths.length) await storage.remove(RUNTIME_ASSETS_BUCKET, copiedPaths);
    throw error;
  }
}

export async function publishInvitationConfigV1Assets(
  draft: AuthoredRuntimeDraft,
  sources: RuntimeSourceAsset[],
  storage: RuntimeStorageAdapter,
  lighten: typeof lightPhoto = lightPhoto,
): Promise<AuthoredRuntimePublished> {
  const sourceById = new Map(sources.map((asset) => [asset.id, asset]));
  const copiedPaths: string[] = [];

  try {
    const assets = [];
    for (const reference of draft.assets) {
      const source = sourceById.get(reference.assetId);
      const extension = source ? extensionForMimeType(source.mime_type) : null;
      if (!source || !extension) throw new Error("Invalid authorized runtime asset");

      const { data, error: downloadError } = await storage.download("project-assets", source.storage_path);
      if (downloadError || !data) throw downloadError ?? new Error("Runtime asset source is missing");

      // Historical Shared snapshots keep the exact copy they were approved with.
      const { role } = reference;
      const light = draft.release.implementationKey !== "shared-runtime" && isLightened(role, source.mime_type) ? await lighten(data, role) : null;
      const path = `runtime/${randomUUID()}/${randomUUID()}.${light ? "webp" : extension}`;
      const { error: uploadError } = await storage.upload(RUNTIME_ASSETS_BUCKET, path, light ?? data, {
        contentType: light ? "image/webp" : source.mime_type,
      });
      if (uploadError) throw uploadError;
      copiedPaths.push(path);
      assets.push({ path, role: reference.role, alt: reference.alt });
    }
    return { ...draft, assets } as AuthoredRuntimePublished;
  } catch (error) {
    if (copiedPaths.length) await storage.remove(RUNTIME_ASSETS_BUCKET, copiedPaths);
    throw error;
  }
}
