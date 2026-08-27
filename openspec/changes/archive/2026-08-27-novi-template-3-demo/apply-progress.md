# Apply Progress — novi-template-3-demo

**Status**: success (all 19 tasks / 7 phases complete; gates green except 3 pre-existing integration failures — see Risks)
**Mode**: Strict TDD (hermetic vitest, node-env)
**Branch**: `feat/template-3-elegante-demo` (from main @ 2c9d583) — single PR, 6 work-unit commits + 1 chore(sdd) bookkeeping commit
**Date**: 2026-08-27

## Executive Summary

Implemented `elegante-v1` as a data-only registration-economy demo (issue #40): new folder (`config/theme/definitions/compose/index`) reusing the 7 shared sections + bespoke `gallery`, the 3 one-line registrations (registry entry, `TemplateIdSchema` literal, renderer COMPOSES), the 3 test-guard syncs, a pre-rows CHECK migration with rollback block, an integration suite (0-rows proof + 3 ids OK + unknown → 23514), an e2e case (create→edit→save→publish→public render, template selected by VALUE), and the 3 doc fixes (doc-review REQUIRED WORK #1/#2/#7). Zero editor/renderer-logic edits (grep-proven). Full unit suite green 435/435 (baseline 425); integration: my new suite 4/4 + 5 existing suites pass, 3 pre-existing rls-matrix guest failures confirmed at pristine main (unrelated); e2e 18/18 green.

## TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 1.1 enum literal | `src/templates/registry.test.ts` + `src/components/landing/source-contracts.test.ts` (existing parity guards) | Unit | ✅ 425/425 baseline | ✅ Written (existing guard fails: enum3≠registry2, case6 2≠3) | ✅ Passed after registry entry (GREEN-A) | ➖ Single scenario (parity guard is exhaustive by design) | ➖ None needed |
| 2.1 config.ts | `src/templates/definitions.test.ts` (completeness/e2e-anchor suites) | Unit | ✅ 425/425 | ✅ Written (guard RED until 3.1) | ✅ tsc 0 + suite green at 3.1 | ✅ 7 sections × full leaf set vs basic | ➖ None needed (mirror of basic) |
| 2.2 theme.ts | purity suite (no test pins values; definitions placeholder pinned) | Unit | ✅ 425/425 | ✅ Written | ✅ tsc 0 | ✅ 3 tokens, live serif stack | ➖ None needed |
| 2.3 definitions.ts | `src/templates/definitions.test.ts` (completeness + e2e anchors + purity) | Unit | ✅ 425/425 | ✅ Written | ✅ tsc 0; suite green at 3.1 | ✅ e2e anchors Fecha/Título/Hero/Georgia,serif; 0 new exemption keys | ➖ None needed (exact mirror of basic) |
| 2.4 compose.tsx | `src/templates/registry.test.ts` (adapters↔renderOrder it.each) | Unit | ✅ 425/425 | ✅ Written | ✅ tsc 0; covered at 3.2 | ✅ Object.keys(adapters) ≡ renderOrder via it.each | ➖ None needed |
| 2.5 index.ts | `src/templates/definitions.test.ts` (registration economy + purity) | Unit | ✅ 425/425 | ✅ Written | ✅ tsc 0; green at 3.1 | ✅ entry.definitions deep-equals module import | ➖ None needed |
| 2.6 registry.ts | parity tests (existing) | Unit | ✅ 425/425 | ✅ Written (RED from 1.1) | ✅ GREEN-A (parity passes) | ✅ Object.keys ≡ enum 3/3 | ➖ None needed |
| 2.7 renderer COMPOSES | tsc exhaustive `Record<TemplateId,…>` + parity | Unit | ✅ 425/425 | ✅ Written (RED from 1.1) | ✅ tsc 0 (exhaustive Record forces entry) | ✅ COMPOSES 3 entries compiles | ➖ None needed |
| 3.1 definitions.test.ts sync | `src/templates/definitions.test.ts` | Unit | ✅ 425/425 | ✅ Written (TEMPLATE_IDS + loadDefs branch + exemptions) | ✅ suite green (435) | ✅ exemptions = basic's set, no new keys; staleExemptions auto-covers | ➖ None needed |
| 3.2 registry.test.ts sync | `src/templates/registry.test.ts` | Unit | ✅ 425/425 | ✅ Written (COMPOSES map + wrap assertion) | ✅ green | ✅ it.each covers elegante | ➖ None needed |
| 3.3 source-contracts sync | `src/components/landing/source-contracts.test.ts` case 6 | Unit | ✅ 425/425 | ✅ Written (RED from 1.1) | ✅ green | ✅ 3-id pin; R8 intact | ➖ None needed |
| 4.1 migration | `tests/integration/elegante-template-check.test.ts` (behavior) | Integration | N/A (new) | ✅ Written | ✅ 4/4 after `supabase migration up` | ✅ 3 ids OK + unknown 23514 + 0 pre-rows | ➖ None needed (00003 copy pattern) |
| 4.2 integration test | `tests/integration/elegante-template-check.test.ts` | Integration | ✅ 5 existing suites pass (3 pre-existing rls-matrix failures confirmed at pristine main) | ✅ Written | ✅ 4/4 | ✅ 3 valid ids + 1 unknown (23514) + cleanup | ➖ None needed |
| 5.1 e2e case2 | `e2e/create-edit-publish.spec.ts` | E2E | ✅ case1 passes | ✅ Written | ✅ 2/2 (case1 + case2) | ✅ full e2e 18/18 | ➖ None needed |
| 6.1 README L40 | none (doc-review REQUIRED WORK #1) | Docs | — | — | ✅ applied | — | — |
| 6.2 root README L95 | none (doc-review #2) | Docs | — | — | ✅ applied | — | — |
| 6.3 ADR-0002 steps 4–5 | none (doc-review #7) | Docs | — | — | ✅ applied | — | — |
| 7.1–7.7 gates | full suite + greps | All | — | — | ✅ see Gates | — | — |

### Test Summary
- **Total tests written**: 5 new (4 integration + 1 e2e); guards extended across 3 existing suites (+10 unit assertions: 435 vs 425)
- **Total tests passing**: 435 unit + 4 integration (new) + 18 e2e
- **Layers used**: Unit (435), Integration (4 new + 31 passing existing), E2E (18)
- **Approval tests** (refactoring): None — no refactoring tasks
- **Pure functions created**: 0 (data-only files; no new logic)

## Gates

| Gate | Result | Proof |
|------|--------|-------|
| 7.1 `pnpm test` | ✅ green | 435 passed / 54 files (baseline 425) |
| 7.2 `pnpm lint` | ✅ green (0 errors, 2 pre-existing warnings in rls-matrix.test.ts) | exit 0 |
| 7.3 `pnpm tsc --noEmit` | ✅ green | exit 0 |
| 7.4 `pnpm build` | ✅ green | exit 0; 11 routes |
| 7.5 `pnpm test:integration` | ⚠️ 3 pre-existing failures | my suite 4/4 + 5 suites pass; rls-matrix 3 guest tests fail at PRISTINE main too (verified via stash) — unrelated to this change |
| 7.6 `pnpm test:e2e` | ✅ green | 18/18 (17 baseline + case2) |
| 7.7 zero-edits | ✅ proven | grep: only 3 registrations outside src/templates/**; zero diffs in `src/lib/editor/**`, `BESPOKE_PANELS`, `EditorClientWrapper` |

## Work-Unit Commits (6 + 1 bookkeeping)

| # | Commit | Files | Gate |
|---|--------|-------|------|
| 1 (RED) | `feat(templates): add elegante-v1 literal to TemplateIdSchema enum` | event.ts | `pnpm test` RED (3 expected failures) |
| 2 (GREEN-A) | `feat(templates): add elegante-v1 data-only template entry and registrations` | folder + registry.ts + InvitationRenderer.tsx (7 files, +256) | tsc 0; parity green; case 6 RED |
| 3 (GREEN-B) | `test(templates): sync the 3 test guards for elegante-v1` | definitions.test.ts, registry.test.ts, source-contracts.test.ts | `pnpm test` green 435 |
| 4 (DB) | `feat(db): extend events_template_check to elegante-v1 pre-rows + integration test` | migration + integration test (+93) | integration 4/4 |
| 5 (E2E) | `test(e2e): add elegante-v1 create-edit-publish case to critical flow` | create-edit-publish.spec.ts (+47) | e2e 2/2 |
| 6 (DOCS) | `docs(invitations): fix stale no-DB-change claims and ADR-0002 recipe` | 2 READMEs + ADR-0002 | doc-review REQUIRED WORK |
| 7 (chore) | `chore(sdd): mark novi-template-3-demo tasks complete and record apply-progress` | tasks.md [x] + apply-progress.md | — (repo convention: openspec artifacts travel with the change) |

## Risks / Issues

1. **3 pre-existing integration failures** (rls-matrix guest tests: `get_guest_rsvp` identity/token resolution ×3). Verified at pristine main (stash test). **Not caused by this change** — needs a maintainer decision (likely guests DB/seed drift on the local stack; possibly stale migrations vs seed).
2. **Changed lines 421 vs forecast ~330–390** — 21 over the 400 review budget, driven by the required exact-mirror data files (definitions.ts 106L mirrors basic's required non-exempt leaves — trimming would fail the completeness guard) and config.ts 68L mirror. Mechanical data, low review load; work-unit commits keep it reviewable. Flag for the maintainer: single-PR Low risk stands, or split if preferred.
3. **Gate-order dependency**: integration suite's `beforeAll` 0-rows proof fails if e2e ran first and left an elegante row (e2e has no cleanup by design). Canonical gate order (test → lint → tsc → build → integration → e2e) is safe; re-running integration after e2e requires cleaning e2e artifacts. Documented in the integration suite header.
4. **Spec delta / deviations**: none — implementation matches design.md exactly (case-6 hardcoded pin per design-decisions #1012; migration filename `20260827000001_elegante_template_check.sql`; e2e select-by-value). The `elegante-v1` definitions intentionally mirror basic's including `displayFallback` values overridden to the elegant palette (#4A3F35/#B08D57) — labels/anchors identical (spec-compliant; no test pins displayFallback).

## Next Recommended

Fresh review of the 7 local commits → open single PR to main referencing issue #40 (`feat/` branch already created). Do NOT push/PR yet (per orchestrator instruction).