import {
  AuthoredRuntimeDraftSchema,
  AuthoredRuntimePublishedSchema,
  type AuthoredRuntimeDraft,
} from "./authoredConfig";
import { fingerprintRuntimeSource } from "./sourceFingerprint";

export const RUNTIME_APPROVAL_POLICY = "manual" as const;

export type RuntimeLifecycleState =
  | "empty"
  | "generated"
  | "approved"
  | "stale"
  | "published";

export function fingerprintInvitationConfigDraft(draft: AuthoredRuntimeDraft): string {
  return fingerprintRuntimeSource(AuthoredRuntimeDraftSchema.parse(draft));
}

function withoutCaptureTime(draft: AuthoredRuntimeDraft) {
  return {
    ...draft,
    provenance: {
      ...draft.provenance,
      capturedAt: undefined,
    },
  };
}

/**
 * A fresh compilation may have a different capture timestamp. Every source
 * fingerprint and every renderable decision must otherwise remain identical.
 */
export function isSameInvitationConfigCandidate(
  approved: AuthoredRuntimeDraft,
  current: AuthoredRuntimeDraft,
): boolean {
  return fingerprintRuntimeSource(withoutCaptureTime(approved))
    === fingerprintRuntimeSource(withoutCaptureTime(current));
}

export function resolveRuntimeLifecycleState(input: {
  draft: unknown;
  draftFingerprint: string | null;
  draftStale: boolean;
  approvedFingerprint: string | null;
  publishedFingerprint: string | null;
  publishedRuntime: unknown;
  eventStatus: string;
}): RuntimeLifecycleState {
  const draft = AuthoredRuntimeDraftSchema.safeParse(input.draft);
  if (!draft.success || !input.draftFingerprint) return "empty";
  if (fingerprintInvitationConfigDraft(draft.data) !== input.draftFingerprint) return "stale";
  if (input.draftStale) return "stale";

  const published = AuthoredRuntimePublishedSchema.safeParse(input.publishedRuntime);
  if (
    input.eventStatus === "published"
    && published.success
    && input.publishedFingerprint === input.draftFingerprint
  ) {
    return "published";
  }
  if (input.approvedFingerprint === input.draftFingerprint) return "approved";
  return "generated";
}
