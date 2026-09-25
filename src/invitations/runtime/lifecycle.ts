import {
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
  type InvitationConfigV1Draft,
} from "./invitationConfigV1";
import { fingerprintRuntimeSource } from "./sourceFingerprint";

export const RUNTIME_APPROVAL_POLICY = "manual" as const;

export type RuntimeLifecycleState =
  | "empty"
  | "generated"
  | "approved"
  | "stale"
  | "published";

export function fingerprintInvitationConfigDraft(draft: InvitationConfigV1Draft): string {
  return fingerprintRuntimeSource(InvitationConfigV1DraftSchema.parse(draft));
}

function withoutCaptureTime(draft: InvitationConfigV1Draft) {
  return {
    ...draft,
    provenance: {
      source: draft.provenance.source,
      sourceRevision: draft.provenance.sourceRevision,
      sources: draft.provenance.sources,
    },
  };
}

/**
 * A fresh compilation may have a different capture timestamp. Every source
 * fingerprint and every renderable decision must otherwise remain identical.
 */
export function isSameInvitationConfigCandidate(
  approved: InvitationConfigV1Draft,
  current: InvitationConfigV1Draft,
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
  const draft = InvitationConfigV1DraftSchema.safeParse(input.draft);
  if (!draft.success || !input.draftFingerprint) return "empty";
  if (fingerprintInvitationConfigDraft(draft.data) !== input.draftFingerprint) return "stale";
  if (input.draftStale) return "stale";

  const published = InvitationConfigV1PublishedSchema.safeParse(input.publishedRuntime);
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
