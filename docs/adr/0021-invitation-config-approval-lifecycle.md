# ADR 0021: InvitationConfigV1 explicit approval lifecycle

- Status: accepted
- Date: 2026-09-25
- Roadmap: `SR-P0-11`
- Supersedes: ADR-0017 product lifecycle

## Context

ADR-0017 made generation and publication one compensated product operation.
That protected atomicity, but it did not let an administrator inspect and
explicitly approve the structured configuration that would become public.
ADR-0018 subsequently defined `InvitationConfigV1`, an approved-draft boundary
and independent source fingerprints.

## Decision

Shared Runtime uses four explicit operations:

```text
generate -> preview -> approve -> publish
```

Generation recompiles canonical facts, the current registered brief,
commercial access and authorized semantic assets into one validated private
`InvitationConfigV1` draft. It stores the draft plus a SHA-256 fingerprint of
the exact document and clears any previous approval. It does not modify the
existing public snapshot.

Preview reads that same persisted draft. Client media IDs are resolved only on
the authenticated server into short-lived signed URLs from the private bucket;
those URLs are never written back to the draft.

Approval is manual in v1. It records the exact draft fingerprint, timestamp,
authenticated actor and the closed policy value `manual`. Before approval,
Novi recompiles current sources and compares every source fingerprint and
renderable decision, ignoring only the operational capture timestamp. There is
no editable approved copy and no implicit approval on generate, onboarding or
brief save.

Canonical-source writes mark the current draft stale and clear its approval.
The invalidation boundary covers event facts, project slug/package, brief,
effective package capabilities and authorized hero/gallery assets. The prior
public snapshot remains available until another approved draft is published.

Publication validates the persisted draft again, requires its exact manual
approval and freshness, replaces private asset IDs with new opaque public
copies, validates the complete published schema and atomically commits the
public snapshot with the approved draft fingerprint. A failed database commit
removes every public object copied by that attempt.

## Lifecycle states

The admin derives one current-draft state:

- `empty`: no valid fingerprinted `InvitationConfigV1` draft;
- `generated`: valid and fresh, but not approved;
- `approved`: the exact current draft is manually approved;
- `stale`: a source changed or the stored fingerprint no longer matches;
- `published`: the current draft fingerprint is also the valid public snapshot identity.

An older snapshot may remain public while the current draft is generated or
stale. Publication identity is therefore tracked separately from draft and
approval identity.

## Consequences

- Preview and publication share one persisted configuration; publication does
  not silently substitute a fresh compilation.
- Source changes cannot reuse an older approval. Regeneration and a new manual
  approval are required.
- Full history, branching, real-time collaboration and automatic approval
  remain out of scope.
- A future autoapproval workflow must introduce a reviewed policy value and
  authorization contract. Absence of manual interaction is never interpreted
  as approval.
- ADR-0017 remains historical evidence for media compensation and public
  snapshot atomicity, but its one-step admin lifecycle is superseded here.
