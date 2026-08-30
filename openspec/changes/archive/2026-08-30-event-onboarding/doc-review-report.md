# Documentation Review Report: event-onboarding

**Date**: 2026-08-28
**Reviewer**: sdd-doc-review (automated)
**Mode**: openspec — docs WRITTEN in this phase (ADR created, feature README updated) per orchestrator instruction. Report artifact persisted to `openspec/changes/event-onboarding/doc-review-report.md` + replicated to Engram `sdd/event-onboarding/doc-review-report`.

## Executive Summary

The proposal's Documentation Impact is correct and complete: one new ADR (Architecture Docs + ADR item resolved as **CREATE new ADR-0008**, not amend ADR-0007), one feature-doc update (`features/invitations/README.md`), Other: None. Both were executed. The ADR captures the two canonical-source invariants (`form_answers` canonical, `invitation_config` derived), the unidirectional deterministic admin sync (Slice 3), the data-ownership rule with explicit destinations (A. Event / B. form_answers / C. invitation_config / D. Project), and the wizard UX invariants (conceptual unnumbered navigation, back-nav data preservation, capability-driven field visibility, wizard state ≠ persisted truth, final validation re-run). Doc drift found during review: (1) `features/invitations/README.md` capability table's `event-management` row and the `Event` core type are pre-existing sprint1 staleness (missing `project_id`, structured celebration columns, `invitation_config`, `form_answers`) — out of this change's blast radius, flagged for sdd-apply doc hygiene; (2) ADR-0007's "three blob columns" consequences line becomes "four" once `form_answers` lands — point-in-time record, left untouched; ADR-0008 is the authoritative four-blob role reference; (3) root README untouched (proposal: Other = None). No spec README edits performed — delta specs (`event-management`, `commercial-hierarchy`, `package-catalog`, `invitation-editor`) and their READMEs belong to sdd-spec.

## Proposal Checklist Parse

From `proposal.md → ## Documentation Impact`:

| Item | Proposal says | Disposition |
|---|---|---|
| Architecture Docs | "Update `docs/adr/` — nuevo ADR (o amend ADR-0007): sistema canónico de captura (form_answers, registry declarativo, form ≠ editor) + roles de los 4 blobs de `events`. Decisión final en doc-review." | ✅ **Decision: CREATE new ADR-0008** (not amend). The two invariants + admin sync + data-ownership are a new long-term convention with its own lifecycle, not an additive extension of ADR-0007's mechanism; ADR-0007 stays a point-in-time record of sprint1. ADR-0008 documents the 4 blob roles explicitly. |
| ADR | "Create ADR: 'Sistema canónico de captura de información de evento' — convención de largo plazo, difícil de revertir conceptualmente." | ✅ **Created** `docs/adr/0008-canonical-event-info-capture.md` (English title per ADR convention; Spanish concept name referenced in the task brief). |
| Feature Documentation | "Update `features/invitations/README.md` — flujo de captura pública (wizard), corrección admin, `form_answers`." | ✅ **Updated** — 5 edit zones (see Feature Documentation below). |
| Other Documentation | "None" | ✅ Confirmed None. No spec READMEs, no root README, no DB docs (DB doc claims verified: `form_answers`/`capabilities`/RPC v2 land in the delta specs at sdd-spec). |

## Actions Performed

### Architecture Documentation

- **File**: `docs/adr/0008-canonical-event-info-capture.md`
  - **Action**: Created (new ADR, next sequential number after 0007)
  - **Summary**: Captures the canonical capture system decision per the ADR template:
    - **Invariant 1** — `events.form_answers` is the CANONICAL representation of what the client responded (NOT a cache of `invitation_config`); private, never anon-readable (CHAR-002 pattern).
    - **Invariant 2** — `invitation_config` is a DERIVED projection for the renderer/editor (computed by pure transform `answersToInvitationConfig(answers, templateDefaultConfig)`, NOT the primary source of onboarding answers).
    - **Slice 3 admin sync** — unidirectional and deterministic: `form_answers → transform → invitation_config`. Admin edits the INPUT (view original answers + correct structured data → update form_answers → recalculate invitation_config); NEVER edits both blobs manually (that recreates two sources of truth / a second editor).
    - **Data ownership rule** — explicit destinations: **A. Event** structured columns (type/date/time/location/celebrant — operational/indexable); **B. form_answers** (guestCount, hosts, message, dressCode… — flexible onboarding-specific); **C. invitation_config** (only the render projection: hero, story, event, dressCode…); **D. Project** (`projects` row: package_id/template_id/slug/status — commercial unit, not an answer destination). Principle: one canonical home per field; C holds only derived copies; no duplicated data with no winner.
    - **Wizard UX invariants** — conceptual unnumbered navigation (Tipo de evento → Tu evento → Información → Revisar → Crear proyecto; NO internal "Paso 1/2/4" naming); back navigation never loses data; non-applicable fields disappear per definition/capabilities; wizard state ≠ persisted truth (wizard state → validate → RPC → form_answers → project/event); final validation re-runs before creating the project.
    - **Form ≠ editor** — the wizard writes ANSWERS only; the pure transform runs server-side; the editor stays the "how it looks" surface.
  - References ADR-0007 (commercial data model), ADR-0006, ADR-0004.

### ADR

- **Status**: Created
- **File**: `docs/adr/0008-canonical-event-info-capture.md`
- **Title**: Canonical Event-Info Capture (form_answers canonical, invitation_config derived, unidirectional admin sync)
- **Rationale**: This is a permanent convention (where event information lives, who writes which blob, how the admin corrects) that is conceptually hard to reverse — the proposal's own ADR justification ("convención de largo plazo, difícil de revertir conceptualmente"). It extends, but does not amend, ADR-0007: ADR-0007 records sprint1's data model; ADR-0008 records the answer-vs-projection split that sprint1 did not decide (sprint1 built `invitation_config` directly from form fields). Status marked **Accepted** (matching the immediate precedent ADR-0007, whose decisions were likewise user-confirmed at doc-review time; the invariants in this ADR are user-confirmed and authoritative per the orchestrator).

### Feature Documentation

- **File**: `features/invitations/README.md`
  - **Action**: Updated (5 additive edit zones; existing structure/formatting preserved)
  - **Summary**:
    1. Opening paragraph — one clarifying sentence: the public wizard auto-creates the full project draft (`customer → order → project → event`, ADR-0007/0008) which Novi reviews/corrects from the input side; the manual handoff flow remains for asesoría (`service_requests`).
    2. Capabilities table — added `event-onboarding` and `public-event-onboarding` rows (registry + filter + `form_answers` + transforms + RPC/action v2; wizard cards + conceptual navigation + RHF/Zustand + no new deps).
    3. Architecture section — added the onboarding pipeline diagram (Event Type → definition → capabilities filter → wizard → createProjectDraft v2 → structured cols + form_answers + invitation_config → RPC v2 → transaction) plus the four-blob role statement (`draft_config`, `invitation_config`, `published_config`, `form_answers`).
    4. New **Flow 8 — Public Event-Info Wizard (event-onboarding)**: conceptual unnumbered navigation, declarative definitions + capability filtering, state/back-nav semantics, submit pipeline (final validation re-run, pure server-side transform, strict `InvitationConfigSchema` boundary), persistence roles.
    5. New **Flow 9 — Admin Correction of Project Events (Slice 3)**: view (form_answers + derived config + structured data; template via `projects.template_id → templates.definition_ref` join — fixes the current `basic-event-v1` default blind spot for project events), correct (edit the INPUT → recalculate `invitation_config`; never both blobs), publish unchanged, backward-compat for drafts without `form_answers`.

### Other Documentation

- **File**: none
  - **Action**: No changes — proposal marked Other Documentation as None, and the skill's Hard Rules forbid generating documentation not requested. Spec READMEs (`package-catalog`, `commercial-hierarchy`, etc.) and the delta specs themselves are sdd-spec phase work, not doc-review.

## Doc Drift Found

| File | Finding | Action |
|---|---|---|
| `features/invitations/README.md` L11 (capability table `event-management` row) | Pre-existing sprint1 staleness: row lists only `draft_config`/`published_config`, omits `project_id`, structured celebration columns, `invitation_config`, `form_answers` | No action in doc-review (out of this change's blast radius, descriptive row); flagged for sdd-apply doc hygiene if the file is touched |
| `features/invitations/README.md` L139 (Core Types `Event`) | Pre-existing sprint1 staleness: type omits `project_id`, celebration columns, `invitation_config`; `form_answers` also absent now | No action — pre-existing; adding `form_answers` to a partially-stale type would look arbitrary; flag for sdd-apply doc hygiene |
| `docs/adr/0007` Consequences | "events now carries three blob columns" becomes four once `form_answers` lands | No edit — ADR-0007 is a point-in-time record; ADR-0008 is the authoritative four-blob role reference (explicitly linked) |
| `features/invitations/README.md` L140 (`TemplateId = 'basic-event-v1'`) | Pre-existing staleness (3 template ids) — already flagged by astro-pattern-system doc-review | No action — pre-existing |
| Root `README.md` | No change required (proposal Other = None); spec-enumeration staleness flagged by prior reviews remains optional | No action |

Verified clean (grep): `openspec/specs/event-management`, `commercial-hierarchy`, `package-catalog`, `invitation-editor`, `public-invitation`, `slug-collision` specs and READMEs need NO doc-review edits — their deltas are sdd-spec work (the working tree already carries sprint1's `event-management`/`public-invitation` spec updates from the pending archive). No migration/DB doc edits in this phase beyond the ADR's blob-role statement (`form_answers` RLS no-fuga, `packages.capabilities`, RPC v2 are spec'd at sdd-spec, not documented here).

## Summary

- Architecture docs changed: **1 created** (`docs/adr/0008-canonical-event-info-capture.md`)
- ADRs created: **1** (`0008`; ADR-0007 untouched by decision)
- Feature docs changed: **1** (`features/invitations/README.md` — 5 additive zones)
- Other docs changed: **0**
- Total doc delta: ~110 lines — inside the 400-line review budget

**Status**: success
**Summary**: Documentation review completed for `event-onboarding`. 1 ADR created, 1 feature doc updated (5 zones), 0 other docs; 2 pre-existing sprint1 staleness items flagged for apply hygiene; ADR-0008 is the authoritative four-blob/ownership reference.
**Artifacts**: `openspec/changes/event-onboarding/doc-review-report.md` | Engram `sdd/event-onboarding/doc-review-report`
**Next**: sdd-spec — fold the Capabilities contract (2 new specs `event-onboarding` + `public-event-onboarding`; 4 deltas `event-management`, `commercial-hierarchy`, `package-catalog`, `invitation-editor`) and carry the ADR-0008 invariants into the `event-management` delta's `form_answers` requirement (no-fuga scenario) and the `invitation-editor` delta's Slice-3 sync requirement.
**Risks**: (1) if sdd-apply edits `invitation_config` from the admin without the recalculate step, the ADR-0008 unidirectional invariant is violated — enforce via the transform-only writer rule; (2) pre-onboarding drafts without `form_answers` must degrade gracefully in the admin view (spec'd, not yet coded); (3) e2e anchors of `create-project-draft.spec.ts` break with the wizard — in-slice update is already planned (proposal risk table).
**Skill Resolution**: paths-injected (sdd-doc-review, cognitive-doc-design via skill tool)