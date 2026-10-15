import { PublishedInvitationDataSchema, SharedRuntimeDraftDocumentSchema } from "./schema";
import {
  publishInvitationConfigV1Assets,
  publishSharedRuntimeAssets,
  RUNTIME_ASSETS_BUCKET,
  type RuntimeSourceAsset,
  type RuntimeStorageAdapter,
} from "./publishAssets";
import type { SharedRuntimeDraftDocument, SharedRuntimePublishedDocument } from "./types";
import {
  AuthoredRuntimeDraftSchema,
  AuthoredRuntimePublishedSchema,
  type AuthoredRuntimeDraft,
  type AuthoredRuntimePublished,
} from "./authoredConfig";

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

export type PersistInvitationConfigV1Snapshot = (
  draft: AuthoredRuntimeDraft,
  published: AuthoredRuntimePublished,
) => Promise<{ error: Error | null }>;

export async function publishInvitationConfigV1Snapshot(input: {
  draft: AuthoredRuntimeDraft;
  sources: RuntimeSourceAsset[];
  storage: RuntimeStorageAdapter;
  persist: PersistInvitationConfigV1Snapshot;
}): Promise<AuthoredRuntimePublished> {
  const draft = AuthoredRuntimeDraftSchema.parse(input.draft);
  const published = await publishInvitationConfigV1Assets(draft, input.sources, input.storage);
  const validated = AuthoredRuntimePublishedSchema.safeParse(published);
  const copiedPaths = published.assets.map((asset) => asset.path);

  if (!validated.success) {
    if (copiedPaths.length) await input.storage.remove(RUNTIME_ASSETS_BUCKET, copiedPaths);
    throw new Error("Invalid published InvitationConfigV1 document");
  }

  try {
    const { error } = await input.persist(draft, validated.data);
    if (error) throw error;
    return validated.data;
  } catch (error) {
    if (copiedPaths.length) await input.storage.remove(RUNTIME_ASSETS_BUCKET, copiedPaths);
    throw error;
  }
}
