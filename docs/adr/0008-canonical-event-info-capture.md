# ADR-0008: Canonical Event-Info Capture (form_answers canonical, invitation_config derived, unidirectional admin sync)

**Status**: Accepted

**Date**: 2026-08-28

**Context**

Novi's public intake (`/request`) currently has two capture surfaces — `ProjectForm` (self-serve) and `RequestForm` (asesoría) — with no declarative definition, no raw answers persisted, and no way for Novi to complete or correct a project event after creation. `sprint1-sales-machine` (ADR-0007) established the commercial hierarchy `customer → order → project → event` and an `invitation_config` blob built directly from the form's event fields by the `create_project_draft` RPC.

The user's objective: ONE canonical, declarative, guided event-info capture, shared progressively by the sales channels and decoupled from the visual invitation editor. The change `event-onboarding` replaces the event fields of `ProjectForm` with a declarative wizard (`EventFormDefinition` registry + per-type deltas + capabilities filter), adds a raw-answers blob so Novi can later review and correct a project event, and now permits safe conditional navigation through a versioned acyclic graph.

This decision permanently defines where event information lives. `events` already carries three blobs (`draft_config` legacy editor, `invitation_config` new flow, `published_config` public snapshot); adding `form_answers` makes four. Without an explicit ownership rule, the same datum (e.g. dress code) can land in several blobs with no winner.

**Decision**

1. **`events.form_answers` is the CANONICAL representation of what the client responded.** It is the single source of truth for onboarding answers — NOT a cache of `invitation_config`. It is a private column (never anon-readable; CHAR-002 pattern — only `project_id` is anon-granted), written only through the server-side RPC path.

2. **`invitation_config` is a DERIVED projection for the renderer/editor.** It is computed by a pure transform `answersToInvitationConfig(answers, templateDefaultConfig)` (merge with `updateSection` semantics), never hand-authored from answers. It is NOT the primary source of onboarding answers.

3. **Slice 3 admin sync is unidirectional and deterministic**: `form_answers → transform → invitation_config`. The admin edits the INPUT — view the original answers + correct structured data → update `form_answers` → recalculate `invitation_config`. The admin NEVER edits both blobs manually: that would recreate two sources of truth (a second editor).

4. **Data ownership rule — one canonical home per field:**
   - **A. Event** (structured `events` columns): operational/indexable data — `type`, `date`, `time`, `location`, `celebrant`. Queryable/filterable; the only anon-visible `events` column is `project_id`.
   - **B. `form_answers`**: flexible onboarding-specific answers — `guestCount`, `hosts`, `message`, `dressCode`, and any declarative field with no indexable column.
   - **C. `invitation_config`**: only the projection needed to render — `hero`, `story`, `event` section, `dressCode`… The transform is the ONLY writer of C from answers; a renderer-needed answer is projected here, never hand-edited.
   - **D. Project** (`projects` row, ADR-0007): the commercial/production unit — `package_id`, `template_id`, `slug`, `status`. Not an answer destination.
   - Principle: a field lives in exactly one canonical home (A or B); C holds only derived copies; duplicated data with no winner is forbidden.

5. **Wizard UX invariants.** Navigation is conceptual, not numbered: **Tipo de evento → Tu evento → Información → Revisar → Crear proyecto** (no internal "Paso 1/2/4" naming in the UX). Back navigation never loses data. Non-applicable fields disappear per form definition and package capabilities. Wizard state ≠ persisted truth: wizard state → validate → RPC → `form_answers` → project/event. Final validation re-runs before the project is created.

6. **Form ≠ editor.** The wizard writes ANSWERS only (never `invitation_config`); the pure transform runs server-side. The visual editor remains the "exactly how it looks" surface. The form is template-agnostic — the template is chosen inside the wizard, and only `packages.capabilities` filter visible fields.

7. **Branching is declarative, closed, and server-rechecked.** Navigation MUST be
   represented by a versioned DAG with stable namespaced node/field IDs, an explicit
   `start`, a reachable terminal `revisar`, ordered edges, and only the closed
   predicates `equals`, `in`, `all`, and `any`. Predicates MUST read normalized
   answers only; no `eval`, arbitrary expressions, client-provided definitions, or
   executable transforms are allowed. The pure evaluator returns the deterministic
   reachable path and fields. The client may use that result for UX, but the server
   MUST resolve it again and MUST NOT trust `activePath` or client reachability claims.

8. **Branch changes do not duplicate or retain discarded intake.** Requiredness and
   submission are limited to fields that survive type/supersede/capability filtering
   and are reachable on the resolved path. When a decisive answer changes, the
   wizard MUST recompute from `start`, use visited-node history for back navigation,
   and clear or exclude answers from the abandoned branch according to one explicit
   policy. The initial policy is to clear those branch fields from submission and
   show a visible discard notice. `form_answers` remains a flat canonical answer
   tree; route metadata is optional, additive, and never a second source of truth.

9. **Linear compatibility is mandatory.** A definition without edges MUST behave as
   the existing linear wizard, preserving its conceptual labels and stable anchors.
   Pre-branching drafts or old definition versions MUST fall back safely to the
   documented linear/default behavior rather than failing publication or admin
   correction.

**Why (the non-obvious part)**

- The answers/projection separation is what lets Novi correct a project event later without fighting the renderer: the admin corrects the INPUT (answers/structured data) and the transform re-derives the projection deterministically. Editing the projection instead would make `invitation_config` a second editor.
- The ownership rule resolves the explore P1/P2/P3 tradeoff: structured columns for operational data (queryable), `form_answers` for flexible answers (evolves without ALTERs), `invitation_config` for rendering only (derived, re-validated by `InvitationConfigSchema` at the strict boundary).
- Wizard state is deliberately ephemeral: the persisted truth is `form_answers`; the wizard is a thin composition over the declarative registry, so steps can change without schema migration.

**Consequences**

- Positive: one canonical capture system; Novi can review/correct project events from the input side; the form evolves declaratively (registry + deltas) without ALTERs; the wizard is template-agnostic and capability-driven.
- Positive: backward-compatible — `form_answers` defaults to `'{}'`, no data migration; `RequestForm` frozen (asesoría stays a separate funnel).
- Negative: `form_answers` and `invitation_config` can drift if a writer bypasses the transform — enforced by discipline + validation, not by a DB constraint (both are jsonb).
- Negative: `events` carries four blobs (`draft_config`, `invitation_config`, `published_config`, `form_answers`) until `draft_config` is backfilled/dropped (ADR-0007 follow-up).
- Negative: a branching definition adds graph validation, route-aware requiredness,
  stale-answer cleanup, and a second server-side resolution path to keep client UX
  and trusted submission aligned.
- Neutral: route metadata is intentionally not required for the first increment;
  adding it later must remain additive to the canonical answers contract.
- Neutral: Slice 3 admin scope is deliberately minimal (view/correct/sync); a full admin rebuild is out of scope.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| P2: one structured `events` column per form field | Queryable | Infinite ALTERs as the form grows; contradicts declarative | Rejected (explore P2) |
| P3: answers only inside `invitation_config` | No new blob | Conflates "what you want" with "how it looks"; fields with no config home (guestCount, style) don't fit; breaks form ≠ editor | Rejected (explore P3) |
| Form definitions per template (sibling of `ComponentDefinition`) | Consistent with the editor | Form would depend on the template chosen inside the wizard; duplicates definitions per template | Rejected (explore B) |
| Admin edits both `form_answers` and `invitation_config` | Direct control of rendering | Two sources of truth; recreates a second editor | Rejected — unidirectional sync only |
| Client-declared active path | Simple server payload | Tamperable requiredness and unreachable answers | Rejected — server re-resolves the registered graph |
| Arbitrary expression/DSL evaluator | Flexible conditions | Execution and security surface; hard to validate | Rejected — closed predicates only |
| Wizard with internal "Paso N" naming | Simple labels | Conflicts with conceptual navigation; couples copy to step count | Rejected |

**Related**

- ADR-0007: Commercial Data Model (projects ≠ events; `events` blob roles; SECURITY INVOKER RPC; price snapshot)
- ADR-0006: Schema-Driven Editor (`InvitationConfig` blob, additive fields without `config_version` bump)
- ADR-0004: Private-First Intake Separated from Events
- Change: `event-onboarding` (specs `event-onboarding`, `public-event-onboarding` new; `event-management`, `commercial-hierarchy`, `package-catalog`, `invitation-editor` modified)
- Change: `event-onboarding-branching` (versioned DAG navigation, route-aware validation, and stale-answer cleanup)
