import { PublishedInvitationDataSchema, SharedRuntimeDraftDocumentSchema } from "./schema";
import { publishSharedRuntimeAssets, RUNTIME_ASSETS_BUCKET, type RuntimeSourceAsset, type RuntimeStorageAdapter } from "./publishAssets";
import type { SharedRuntimeDraftDocument, SharedRuntimePublishedDocument } from "./types";

export type PersistSharedRuntimeSnapshot = (
  draft: SharedRuntimeDraftDocument,
  published: SharedRuntimePublishedDocument,
) => Promise<{ error: Error | null }>;

export async function publishSharedRuntimeSnapshot(input: {
  draft: SharedRuntimeDraftDocument;
  sources: RuntimeSourceAsset[];
  storage: RuntimeStorageAdapter;
  persist: PersistSharedRuntimeSnapshot;
}): Promise<SharedRuntimePublishedDocument> {
  const draft = SharedRuntimeDraftDocumentSchema.parse(input.draft);
  const published = await publishSharedRuntimeAssets(draft, input.sources, input.storage);
  const validated = PublishedInvitationDataSchema.safeParse(published);
  const copiedPaths = published.assets.map((asset) => asset.path);

  if (!validated.success) {
    if (copiedPaths.length) await input.storage.remove(RUNTIME_ASSETS_BUCKET, copiedPaths);
    throw new Error("Invalid published runtime document");
  }

  const snapshot = validated.data as SharedRuntimePublishedDocument;
  const { error } = await input.persist(draft, snapshot);
  if (error) {
    if (copiedPaths.length) await input.storage.remove(RUNTIME_ASSETS_BUCKET, copiedPaths);
    throw error;
  }
  return snapshot;
}
