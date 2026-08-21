# Documentation Review Report: personalizacion-step-1

**Date**: 2026-08-21
**Reviewer**: sdd-doc-review (automated)
**Mode**: Review-only pass — see "Proposal Checklist Parse" below. No documentation files were modified outside this artifact.

## Proposal Checklist Parse

From `proposal.md → ## Documentation Impact`:

| Item | State | Disposition |
|---|---|---|
| Architecture docs: delta specs merged at archive | `[ ]` unchecked | Skipped per phase Hard Rules (only `[x]` items are acted on). Delta specs belong to `sdd-spec`. |
| ADR, feature docs, other: none required | `[x]` checked | The only checked item — and it asserts **nothing to write**. Honored: zero docs touched this phase. |

Net effect of the checklist: **0 files updated**. However, the review below found **2 claims that become false at merge time** (both pointing at the deleted compat wrapper) that the `[x] none required` assertion missed, plus one ADR recommendation requiring an owner decision. These are flagged as **proposal gaps**, not silently fixed.

## Verification of the Proposal's Capabilities Contract

Checked against the six actual files under `openspec/specs/`:

| Capability | Proposal claims | Verdict | Evidence |
|---|---|---|---|
| `invitation-template` | Modified | ✅ Correct | Spec L93–94 (`Template-Scoped Styling Contract`) currently **mandates**: "`globals.css` MUST define `:root` defaults + `.template-editorial-calida` overrides." This directly conflicts with the proposal's runtime CSS-var generation from `config.theme`. A delta rewriting this requirement (and its "Scoped tokens applied" scenario) is genuinely required. |
| `template-editorial-calida` | Modified | ✅ Correct | Spec L21 ("SHOULD declarar en `globals.css`") describes the mechanism being removed; L36 references dead var "`--invitation-primary #111827`" (zero consumers per exploration §A) — both need the delta the proposal promises. |
| `public-invitation` | No delta | ✅ Verified | Scenario "Unknown template 404 null-safe" (L21–24) **already requires** `notFound()` for unregistered templates. The change brings *code* into conformance (deleting the basic-fallback); spec text needs no edit. |
| `event-management` | No delta | ✅ With observation | Behaviorally correct — no event-lifecycle behavior changes. Observation for `sdd-spec`: L9 says "`createEvent` MUST validar `isValidTemplateId`", but exploration §C proved `isValidTemplateId()` is exported-and-never-referenced dead code today, and this change does not wire it either (validation flows through Zod `TemplateIdSchema` + the new registry parity test). Intent is met; the named function is not. Optional micro-delta to reword to "registry/Zod validation" — or leave as-is. |
| `invitation-editor` | No delta | ✅ Verified | References `InvitationRenderer` generically (no file path); preview/save/publish flows unchanged. |
| `shared-primitives` | No delta | ✅ Verified | Its core principle (composition stays in `templates/*/sections/`) is *reinforced* by the per-template `compose.tsx` split. |

## Findings by Document

### README.md (repo root)

| Line(s) | Finding | Required action | Priority | Rationale |
|---|---|---|---|---|
| L67 | "`components/invitations/InvitationRenderer.tsx` — shared wrapper, no queries" — **path is deleted by this change** | Update wording → point to canonical `invitations/renderer/InvitationRenderer.tsx` | **High** | Dead pointer in the root README the moment the PR merges. **Proposal gap**: `[x] none required` missed it. Fold into apply-phase tasks (one line). |
| L66 | Registry claim ("extensible without DB changes") | None | — | Becomes *more* true post-change (registry drives labels/options/defaultConfig). |
| L48 | basic-event-v1 section list | None | — | Still accurate; markup byte-identical per proposal. |
| L37 | SQL block says column `template_id`; actual column is `template` (per migrations + event-management spec) | Defer — do **not** fix in this PR | Low | Pre-existing staleness; DB untouched by this change. Same class as ADR-0001 naming drift. Fix opportunistically later. |
| L26 | "`InvitationRenderer` is a Server Component" | Note-only | Low | Imprecise pre-existing nuance (no `"use client"` → compiled into both graphs, per exploration §A). Unchanged by this change. |
| L143 | Spec enumeration lists 4 of 6 specs (omits `shared-primitives`, `template-editorial-calida`) | Defer — optional opportunistic fix | Low | Pre-existing incompleteness from the prior archive; unrelated to this change. |

### features/invitations/README.md

| Line(s) | Finding | Required action | Priority | Rationale |
|---|---|---|---|---|
| L32 | "**Shared renderer** (`components/invitations/InvitationRenderer.tsx`)" — same doomed path as root README | Update wording → canonical path; drop "Server Component" phrasing while there | **High** | Second dead pointer created by the deletion. **Proposal gap**. One-line fix in apply phase. |
| L31 | "*Adding a template = new entry + folder*" claim | Optional wording touch during apply's feature-doc pass | Low-Med | Claim becomes **TRUE** post-change (was aspirational). Slightly incomplete: the recipe now also includes an adapter entry in `templates/<id>/compose.tsx` (+ `themeVars` wiring in `wrap()`). Worth one clause. |
| L11, L64–67 | Type drift: `template_id` field name; `type TemplateId = 'basic-event-v1'` (already stale today — editorial exists); basic-only `SectionId` list | Defer — out of this change's blast radius | Low | Pre-existing debt; fixing here would be scope creep beyond a ~300-line budget. Candidate for a future docs-hygiene pass. |

### docs/adr/0001-jsonb-dual-rsc-zustand.md

**Required action: none. Do not touch in this change.**

- Rationale: ADR-0001 predates this change and does not conflict with it — quite the opposite: Decision #2 says "We will NOT use … two separate renderers," and today's dual entry components (canonical + compat) violate exactly that. **This change restores conformance with the existing ADR rather than superseding any part of it.**
- Known blemishes (stale `template_id` naming in Decision #1; Related-section pointer to the soon-deleted compat path) are acceptable for a point-in-time ADR record. If desired later, a one-line postscript noting the canonical renderer path may be added — never required for correctness here.

### New ADR question — the two embedded architectural decisions

**Verdict: they merit ONE combined ADR (next number would be `0002`), but it must NOT be written in this phase** (Hard Rule: no docs beyond what the proposal requests via `[x]`). Recommended disposition below.

Candidate title: *"ADR-0002: Template Definition Contract v2 — Data-only registry + per-template compose/themeVars modules"*.

Why it clears the bar for an ADR (not just spec deltas):

| Criterion | How the change meets it |
|---|---|
| Reverses a specced mechanism | Styling moves from stylesheet-scoped tokens (what `invitation-template` L94 currently mandates) to runtime-injected CSS vars generated at wrapper level — a real contract reversal, not an implementation detail. |
| Carries non-obvious "why" | The font-cycle trap (self-referencing custom property `--font-serif: var(--font-serif)` silently disabled Playfair) is exactly the rationale future contributors will need when touching `themeVars` — specs record WHAT/MUST, not this WHY. |
| Sets precedent for template #3 | The authoring recipe (data-only `index.ts` + `compose.tsx` adapters + `wrap()`) defines how every future template gets built; alternatives (uniform SectionProps rewrite, whole-config slices) were explicitly weighed in exploration §B. |
| Cross-cutting boundary decision | Keeping components out of the registry (compose module imported only by the renderer) exists because `CreateEventButton` ships the registry client-side — a bundle boundary invisible in the spec deltas alone. |

Recommended mechanics (owner decision needed): amend the proposal's checklist to add `- [ ] ADR-0002 …` so a downstream phase (design doc pass or apply) writes it following `references/adr-template.md`. Alternative: consciously accept spec-deltas-only capture and skip the ADR — workable, but loses the rejected-alternatives record and weakens the README's "Core Decisions (see ADRs)" promise.

### openspec/specs/* deltas

Deferred entirely to `sdd-spec` (next phase), consistent with the unchecked architecture-docs item. Scope confirmed above: exactly `invitation-template` + `template-editorial-calida` need deltas; the other four need none.

### Inline code comments whose truth-status changes

| Location | Comment | Status post-change | Action |
|---|---|---|---|
| `src/templates/basic-event-v1/config.ts` L52–53 | "adding a section only requires appending here and adding its component" | Becomes TRUE but incomplete — adapter entry in `compose.tsx` is also required | Update wording during apply |
| `src/templates/editorial-calida-v1/config.ts` L69–70 | Same claim | Same | Update wording during apply |
| `src/app/[slug]/page.tsx` L94 | "…unless we fallback to basic" | Dies with the deleted fallback block | Self-resolving — no separate task |
| `src/invitations/renderer/InvitationRenderer.tsx` L6 | "import directly to avoid cycle with compat wrapper" | Cycle dies with the compat wrapper | Update during apply |
| `src/invitations/renderer/InvitationRenderer.tsx` L99 | "Convenience wrapper — defaults to basic when no templateId" | Stale once semantics go strict/null-safe | Update during apply |
| `src/templates/registry.ts` L5–7 | "Typed registry… resolves template via this registry" | Stays accurate (more so) | None; optional data-only-contract note |

These are code comments inside files the change already modifies — they belong in the apply-phase task list, not in a doc phase.

## Proposal Gaps Flagged (for orchestrator)

1. **Two dead README pointers** (root `README.md` L67; `features/invitations/README.md` L32) reference the compat wrapper deleted by scope item 4. The `[x] none required` assertion is wrong on this narrow point. Cheapest remedy: add both one-line updates to the apply-phase tasks (or amend the proposal checklist).
2. **ADR-0002 recommendation** (combined theme-vars + composition contract): merits creation, needs orchestrator/user approval to add to the proposal checklist before/at `sdd-spec`.
3. **Minor**: `event-management` L9 names `isValidTemplateId` (dead function, still unwired after this change) — surface to `sdd-spec` as an optional wording micro-delta; not blocking.

## Actions Performed

### Architecture Documentation
- **File**: n/a — **Action**: No changes
- **Summary**: Only checked checklist item asserts "none required"; unchecked delta-spec item belongs to `sdd-spec`.

### ADR
- **Status**: Not required by proposal; **recommended** as gap #2 (ADR-0002, combined contract)
- **File**: none created (Hard Rule compliance)
- **Rationale**: See dedicated section above.

### Feature Documentation
- **File**: `features/invitations/README.md` — **Action**: No changes this phase; High-priority follow-up flagged (L32 dead pointer)

### Other Documentation
- **File**: `README.md` — **Action**: No changes this phase; High-priority follow-up flagged (L67 dead pointer)

## Summary

- Architecture docs changed: 0
- ADRs created: 0 (1 recommended via proposal amendment)
- Feature docs changed: 0 (1 required follow-up flagged)
- Other docs changed: 0 (1 required follow-up flagged)
- Specs verified against proposal contract: 6/6 — proposal reading confirmed correct
