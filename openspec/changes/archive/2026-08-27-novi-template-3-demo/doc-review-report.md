# Documentation Review Report: novi-template-3-demo

**Date**: 2026-08-27
**Reviewer**: sdd-doc-review (automated)
**Mode**: Review-only pass — per orchestrator instruction and repo convention, **no repo docs are modified in this phase**. Every required doc edit is recorded below as REQUIRED WORK deferred to `sdd-apply` slices (same pattern as `personalizacion-step-1` doc-review gap tracking and the in-slice doc tasks of `novi-component-definition-layer`).

## Executive Summary

The proposal's documentation impact is directionally correct but **incomplete in two places**: the spec-delta list omits `event-management` (its CHECK-values requirement and "Migration idempotent both keys" scenario become false at merge) and omits the `public-landing` case-6 guard-documentation row (it hardcodes the 2-id array the test will stop asserting). The proposal's "R8 intact" claim is **verified true** — but the guard *table row* still drifts, so a 1-line sync is required for spec truth. The README fixes are confirmed and precisely located: `features/invitations/README.md` L40 ("No DB change") and — a proposal gap — root `README.md` L95 ("extensible without DB changes"), both made false by the CHECK migration. The ADR-0002 decision: **amend (minimal, recipe section only)** in addition to the mandatory `component-definitions` spec correction — the ADR recipe is the first doc a future template author reads and its step-5 "picks the new entry up automatically" claim is factually false. Total doc delta: ~12–15 lines across 7 files, well inside the 400-line budget.

## Proposal Checklist Parse

From `proposal.md → ## Documentation Impact`:

| Item | Proposal says | Disposition |
|---|---|---|
| Architecture docs | Update `features/invitations/README.md` registry section (remove "No DB change") | ✅ Confirmed necessary — L40, exact fix below. Plus **proposal gap**: root `README.md` L95 "extensible without DB changes" also becomes false. |
| ADR | "recommend amending ADR-0002 recipe ('picks up automatically') — doc-review decides" | ✅ **Decision: amend** — minimal recipe-section edit (see ADR section). |
| Feature docs | Deltas to `invitation-template` + `component-definitions` | ✅ Confirmed necessary and precisely scoped — plus **proposal gap**: `event-management` and `public-landing` (case-6 row) also need 1-line syncs. |
| Other | "none" | ⚠️ Disputed by this review — see `public-landing` finding. |

## Capability-by-Capability Verification

| Capability | Proposal claims | Verdict | Evidence |
|---|---|---|---|
| `template-elegante-v1` (NEW) | New minimal demo template spec | ✅ Correct | No existing spec covers a 3rd template; new capability spec is required (written in `sdd-spec`, not here). Content anchors: basic-style 3-token theme, 7 shared sections, `gallery` bespoke, `supportsGuestIdentity:false`, data-only, exemptions = basic's documented set (SHARED_LEAF + EDITORIAL_ONLY_LEAVES + SHARED_SECTION — no new keys), CHECK migration pre-rows + `-- Rollback (down):` notes. |
| `invitation-template` (MODIFIED) | registry → 3 ids; parity/CHECK notes stale; scenario pins → 3 ids | ✅ Correct, slightly under-specified | Live spec L9 (registry literal 2 entries), L163 ("CHECK de DB sin cambios" — false post-change), L226 (scenario pin 2 ids), L34–37 (scenario "Add second template without migration" — title and "sin ALTER TABLE" both false once the CHECK migration ships; also uses the misspelled example `"elegant-v1"`). L12 GIVEN list is illustrative — optional. L21–24 ("Add second template without table") stays true — no change. |
| `component-definitions` (MODIFIED) | L40 "require only 3 registrations" → add documented test-guard wiring | ✅ Correct, mandatory | L40 "Registration Economy" omits the 3 test-guard files and calls the CHECK migration "a pre-rows follow-up (tracked, out of slice)" — both false in this change (migration is in-slice; guards are mandatory or `pnpm test` goes RED). L25 GIVEN enumerates the two templates — optional extension. |
| `event-management` | *(not listed)* | ❌ **Proposal gap — delta required** | L10 hardcodes `CHECK (template IN ('basic-event-v1','editorial-calida-v1'))` and L25–29 scenario "Migration idempotent both keys" / "ambos valores permitidos" — all false once migration `20260827000001` ships. |
| `public-landing` | No delta (R8 intact; case 6 is a guard sync) | ⚠️ R8 **verified intact** — but the guard *documentation row* drifts | Requirement "Source-Contract Guard Suite" and scenario "Template parity unaffected" (L260–264, no id enumeration) need **no change**. However the case-6 table row (L227) hardcodes `deep-equals ["basic-event-v1","editorial-calida-v1"]` — the test will assert 3 ids after apply, so the row text becomes false. 1-line sync required for spec truth (or registry-derived wording to stop the recurring churn). |

## Findings by Document (REQUIRED WORK — deferred to sdd-apply)

### 1. `features/invitations/README.md` — L40 (proposal-scoped, 1 sentence)

Current (L40 tail): "Adding a template = new entry + `templates/<id>/` folder (incl. `definitions.ts`). No DB change."

**Exact fix**: replace "No DB change." with a statement covering the true wiring, e.g.:

> Adding a template = new entry + `templates/<id>/` folder (incl. `definitions.ts`) + a pre-rows CHECK migration updating `events_template_check` (drop/add + rollback notes) + scoped test-guard syncs — zero editor/renderer-logic edits.

Priority: **High** (proposal-scoped; currently a verify doc-drift warning).

### 2. `README.md` (repo root) — L95 (proposal gap, 1 line)

Current: "`templates/registry.ts` — typed `Record<TemplateId, TemplateDefinition>`; extensible without DB changes."

**Exact fix**: "extensible; each new template ships a pre-rows CHECK migration (see `events_template_check`)" — or drop the trailing clause: "typed `Record<TemplateId, TemplateDefinition>`; registry-driven (new templates ship a pre-rows CHECK migration)".

Priority: **High** — the migration in this change makes "without DB changes" false; same README edit family as #1 (one extra line, no budget impact). This line was already an overclaim since `editorial-calida-v1` (migration 00003), but this change is the natural, in-scope moment to correct it.

### 3. `openspec/specs/event-management/spec.md` — L10 + L25–29 (proposal gap, 2 lines)

- L10: `CHECK (template IN ('basic-event-v1','editorial-calida-v1'))` → `('basic-event-v1','editorial-calida-v1','elegante-v1')`.
- L25 scenario title "Migration idempotent both keys" → "Migration idempotent all keys"; L29 "THEN ambos valores permitidos" → "los tres valores permitidos".

Priority: **High** — spec text becomes false at merge (the exact constraint it documents changes). Keep the "second line of defense" framing intact.

### 4. `openspec/specs/invitation-template/spec.md` — 5 precise touches

- **L4 Purpose**: append provenance line (repo convention): "Actualizado vía `novi-template-3-demo` (2026-08-27): registry 3 ids (`elegante-v1` demo); parity/CHECK notes corregidos; añadir template incluye migración CHECK pre-rows."
- **L9**: registry literal → add `"elegante-v1": EleganteV1Template`.
- **L34–37** scenario "Add second template without migration": reframe title to "Add template with pre-rows CHECK migration"; GIVEN `"elegant-v1"` → `"elegante-v1"`; THEN "sin ALTER TABLE" → "sin ALTER de columnas ni tabla `templates`; migración CHECK pre-rows actualiza `events_template_check`". (This scenario is the natural home for the corrected claim.)
- **L163**: "CHECK de DB sin cambios." → "CHECK de DB actualizado por migración pre-rows al añadir un template (ver `event-management`)."
- **L226** scenario pin: `TemplateIdSchema.options` ≡ `["basic-event-v1","editorial-calida-v1","elegante-v1"]`.
- L12 GIVEN list: optional extension with `elegante-v1` (illustrative — include if the delta is already open).

Priority: **High** (all except L12/L21–24, which stay).

### 5. `openspec/specs/component-definitions/spec.md` — L40 rewrite + optional touches

- **L40** "Registration Economy (ADR-0002 amendment)": correct to the true wiring — adding a template requires the template folder (incl. `definitions.ts`) + 3 one-line static registrations (registry entry, `TemplateIdSchema` literal, renderer `COMPOSES`) **+ 3 scoped test-guard syncs** (`definitions.test.ts` TEMPLATE_IDS/loadDefs/exemptions, `registry.test.ts` local COMPOSES map, `source-contracts.test.ts` case-6 pin) — **zero editor or renderer-logic edits**; the CHECK migration ships pre-rows with rollback notes (in-slice for the demo, per event-management). Add a note that a template reusing basic's sections inherits basic's documented exemption set (SHARED + EDITORIAL_ONLY_LEAVES) without new keys.
- **L25** scenario GIVEN: optional extension `basic-event-v1, editorial-calida-v1 and elegante-v1`.

Priority: **High** (L40 — this is the normative correction of the overclaim); optional (L25).

### 6. `openspec/specs/public-landing/spec.md` — L227 case-6 row (proposal gap, 1 line)

- **L227** row 6 "TemplateIdSchema intacto": `TemplateIdSchema.options` deep-equals `["basic-event-v1","editorial-calida-v1"]` → `["basic-event-v1","editorial-calida-v1","elegante-v1"]`.
- Preferred alternative (future-proof, stops per-template churn): reword the row to "`TemplateIdSchema.options` deep-equals the shipped template ids (registry parity — the landing introduces none)". The scenario at L260–264 already uses id-free wording and needs no edit.
- **R8 contract verified untouched**: no requirement or behavior scenario changes; the landing still introduces no templates.

Priority: **High** (spec truth); the row sync is a guard-documentation edit, not a landing-behavior change.

### 7. `docs/adr/0002-data-only-registry-compose-themevars.md` — ADR amendment (see decision below)

- **L52** step 5: replace "(plus the definitions test picks the new entry up automatically)" with the true wiring: scoped test-guard syncs in `definitions.test.ts` (TEMPLATE_IDS/loadDefs/exemptions), `registry.test.ts` (local COMPOSES map) and `source-contracts.test.ts` (case-6 pin) — guards, not editor/renderer logic; the only genuinely automatic pick-ups are parity + registration-economy.
- **L51** step 4: "later, before rows with the new key exist" → "pre-rows — same change for the demo, later for future templates".
- Decision body (L20–44) untouched; L24 ("updated only by a future migration") remains accurate — this change IS that migration.

### 8. New capability spec (spec-phase deliverable, NOT a doc-review edit)

`template-elegante-v1` — full spec authored in `sdd-spec`. Content anchors per the capability verification table above.

## Optional / No-action findings (pre-existing staleness, out of this change's blast radius)

| File | Line | Finding | Action |
|---|---|---|---|
| `features/invitations/README.md` | L12 | Capability-table row for `invitation-template` lists only `basic-event-v1` (already omitted editorial) | No action — descriptive row, not a count claim; pre-existing. |
| `features/invitations/README.md` | L106 | `type TemplateId = 'basic-event-v1'` (already stale — editorial exists) | No action — pre-existing; candidate for a docs-hygiene pass. |
| `README.md` | L45 | SQL comment `-- 'basic-event-v1' (typed registry)` (already stale — 2 templates) | Optional 1-line: drop the id → `-- (typed registry)`. Fold in with #2 if the file is already touched. |
| `README.md` | L218 | Spec enumeration omits `component-definitions`, `config-migration`, `schema-driven-editor` (stale since the archive) | Optional: if touched, add `template-elegante-v1` (+ the 3 missing). |
| Archive `2026-08-27-novi-component-definition-layer` | follow-up #4 | "Template #3 as demonstration of registration-economy + CHECK migration" — **consumed by this change** | No action — archives are immutable. Informational only. |

Verified clean (grep): `template-editorial-calida`, `public-invitation`, `shared-primitives`, `schema-driven-editor`, `config-migration`, `invitation-editor`, `guest-rsvp`, `service-request-intake`, `test-safety-net` specs, ADR-0001/0003/0004/0005/0006, `openspec/config.yaml`, both README flow sections — no template-count, registry-literal, or CHECK-value references that break. E2E anchors (`Fecha`/`Título`/`Hero`/`Georgia, serif`) are template-agnostic and unaffected.

## Migration / DB docs check

No live doc names `events_template_check` by name. The constraint semantics appear in exactly three live spots, all covered above: `event-management` L10 (+L29), `invitation-template` L163, and the two README "no DB change" claims (L40 features / L95 root). ADR-0002 L24 stays accurate. The new migration's `-- Rollback (down):` block follows repo convention (00002, all `2026082500000x`); `config.yaml rules.proposal` rollback rule satisfied (this migration has no RLS — rollback notes still carried).

## ADR-0002 Decision

**Verdict: AMEND — minimal, recipe-section only — in addition to the mandatory `component-definitions` spec correction. Both, because they serve different readers.**

- The `component-definitions` L40 correction is **required regardless** (it is the live normative source of truth for the registration-economy claim; the proposal already scopes it).
- The ADR amendment is **warranted**, not optional: (a) the change's own intent names it ("correct the ADR-0002 '3 registrations' overclaim"; "no ADR-0002 rewrite (doc-review decides)"); (b) the "Template #3 recipe" is the operative how-to a future template author opens first — its step-5 claim "the definitions test picks the new entry up automatically" is factually false and would send template #4 straight into a RED surprise (the exact failure mode this change exists to prevent); (c) the amendment is 2–3 lines (L51–52), nowhere near a rewrite; the decision body and Alternatives table stay untouched.
- Rejected alternatives: **spec-only** (leaves a known-false instruction in the ADR that future contributors read first), **full ADR rewrite** (out of proposal scope, unnecessary).
- Exact scope: §"Template #3 recipe", steps 4–5 only; wording intent in finding #7 above.

## Summary

- Architecture docs changed: **0 in this phase** (review-only) — **2 REQUIRED** at apply (`features/invitations/README.md` L40, root `README.md` L95)
- ADRs amended: **1** at apply (ADR-0002 recipe steps 4–5)
- Specs delta'd: **4** at apply (`invitation-template`, `component-definitions`, `event-management`, `public-landing` L227) + **1 NEW** capability spec (`template-elegante-v1`, authored in `sdd-spec`)
- Other docs changed: **0** in this phase
- Total doc delta at apply: ~12–15 lines across 7 files — well inside the 400-line budget

**Status**: success (review-only; REQUIRED WORK deferred to sdd-apply slices per repo convention)
**Next**: sdd-spec (fold findings #3–#6 + the new capability spec into the spec slice; carry #1, #2, #7 into apply's doc tasks)
**Risks**: see report body — primarily: proposal's spec-delta list omits `event-management` and `public-landing` (L227); if apply follows the proposal literally, two specs drift. Mitigated by this report's REQUIRED WORK list.
**Skill Resolution**: paths-injected (sdd-doc-review, cognitive-doc-design loaded via skill tool)