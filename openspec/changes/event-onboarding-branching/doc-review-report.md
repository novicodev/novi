# Documentation Review Report: event-onboarding-branching

**Date**: 2026-08-29
**Reviewer**: sdd-doc-review (automated)
**Mode**: openspec — documentation updates applied only to the checked items in `proposal.md`.

## Executive Summary

The branching change requires two documentation updates: extend the invitations
domain contract with route resolution and discarded-branch semantics, and amend
ADR-0008 with durable rules that protect canonical answers from client-controlled
navigation. No new ADR is needed because the proposal explicitly names ADR-0008 and
the existing decision already owns form-versus-projection invariants.

The documentation distinguishes hard contracts from guidance: server re-resolution,
closed predicates, reachable-only requiredness/submission, deterministic cleanup,
linear fallback, and canonical `form_answers` are **MUST** rules. Progressive
disclosure, visited history for Back, visible discard feedback, additive route
metadata, and reduced-motion-safe animation are **SHOULD** guidance.

## Proposal Checklist Parse

| Item | Proposal says | Disposition |
|---|---|---|
| Architecture / ADR | Update invitations README and ADR-0008 with routes and no duplication | ✅ Applied to both requested files |
| Other documentation | None | ✅ No other docs edited |

## Actions Performed

### Architecture Documentation

- **File**: `docs/adr/0008-canonical-event-info-capture.md`
  - **Action**: Updated
  - **Summary**: Added the versioned DAG contract, closed predicate allowlist,
    server-side re-resolution, route-aware requiredness, abandoned-branch cleanup,
    flat canonical answers, linear compatibility fallback, and rejected unsafe
    alternatives. Existing answer/projection ownership remains authoritative.

### ADR

- **Status**: Updated; no new ADR required
- **File**: `docs/adr/0008-canonical-event-info-capture.md`
- **Title**: Canonical Event-Info Capture
- **Rationale**: Branching extends the same long-lived ownership decision rather than
  introducing a separate architectural boundary. A new ADR would duplicate the
  canonical-answer/no-duplication decision.

### Feature Documentation

- **File**: `features/invitations/README.md`
  - **Action**: Updated
  - **Summary**: Added graph/evaluator terms to capability and pipeline descriptions;
    documented deterministic route resolution, reachable fields, visited-node Back,
    abandoned-branch cleanup, review filtering, server trust boundary, and linear
    fallback while preserving the `form_answers` → `invitation_config` rule.

### Other Documentation

- **File**: None
  - **Action**: No changes
  - **Summary**: The proposal marks all other documentation as out of scope.

## MUST / SHOULD Review

### MUST

- Registered navigation is a versioned acyclic graph with stable IDs, explicit start,
  terminal review, ordered edges, and closed predicates.
- The server re-resolves the route and rejects unreachable answers; it never trusts
  `activePath`.
- Only reachable, capability-visible fields can be required or submitted.
- Changing a decisive answer deterministically clears or excludes abandoned-branch
  answers, without creating a second canonical store.
- Linear definitions and pre-branching drafts retain safe fallback behavior.

### SHOULD

- Explain why a decision reveals subsequent questions.
- Use visited-node history for Back and show a visible, reversible discard notice.
- Keep the review summary limited to the effective route and preserve stable anchors.
- If motion is added, use only opacity/transform and honor `useReducedMotion`; motion
  must not be required for content, focus, validation, or submission.
- Keep route metadata additive and avoid a migration unless resume/audit becomes an
  explicit requirement.

## Scope Boundaries and Risks

Canonical OpenSpec specs (`event-onboarding`, `public-event-onboarding`, and related
contracts) were reviewed but not edited: the proposal marks “Sin otros documentos”,
and spec deltas belong to the subsequent `sdd-spec` phase. Code, migrations, and tests
were not modified.

Risks carried forward: stale answers can leak into transforms if cleanup and reachable
field filtering diverge; client/server evaluators can drift; graph validation can admit
cycles or dead ends; definition versions can make old drafts unreadable; and the
branching UX can break existing anchors. The next phase must turn these rules into
explicit scenarios and preserve the 400-line stacked-slice guard.

## Summary

- Architecture docs changed: **1 updated** (`docs/adr/0008-canonical-event-info-capture.md`)
- ADRs created: **0** (existing ADR-0008 amended)
- Feature docs changed: **1 updated** (`features/invitations/README.md`)
- Other docs changed: **0**
- Code or migrations changed: **0**
- Total documentation delta: within the 400-line review budget

**Status**: success
**Next**: sdd-spec
**Risks**: Server/client route drift, stale branch answers, invalid graph definitions, and old-draft/version compatibility.
**Skill Resolution**: paths-injected (sdd-doc-review, cognitive-doc-design)
