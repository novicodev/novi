# Apply Progress: personalizacion-step-1

**Date**: 2026-08-21 · **Mode**: Strict TDD (config `strict_tdd: true`, runner `pnpm test` / vitest ^4.1.11, node env) · **Store**: openspec
**Delivery**: SINGLE PR with maintainer-approved **size:exception** (approved 2026-08-21). No chained PRs.
**Branch**: `feat/personalization-step-1` (off `main` @ 78db08b). PR not opened — verify phase first.

## Status: ALL 19/19 TASKS COMPLETE

## Work-Unit Commits (branch order)

| Commit | Unit | Contents |
|---|---|---|
| `b3e7401` | pre-existing | chore(sdd): archive novi-template-editorial-calida + stage personalizacion-step-1 artifacts (bookkeeping from earlier phases; candidate to exclude from feature PR) |
| `8e0fc48` | Phase 1 | feat(templates): pure themeVars mapper with font-cycle guard (TDD RED→GREEN→REFACTOR) |
| `799d7ef` | Phase 2 | feat(templates): per-template compose modules behind registry parity guards |
| `a12e3a2` | Phase 3 | refactor(renderer): generic renderOrder-driven dispatch over compose modules |
| `8098521` | Phase 4 | refactor(templates): admin surfaces and seeds derive from registry |
| `4b7b680` | Phase 5 | refactor(invitations): delete compat wrapper + repoint editor preview |
| `c155be8` | Phase 6 | fix(templates): drop stylesheet token block for wrapper-injected vars |
| `f3c24b1` | Phase 7 | feat(invitations): 404 for unregistered template ids on public route |
| `54f0834` | Phase 8.1–8.2 | docs(readme): canonical renderer references |

## TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 1.1/1.2 | `src/templates/themeVars.test.ts` (14 cases) | Unit | ✅ 61/61 baseline | ✅ module missing → import failure | ✅ 14/14 | ✅ 8 input classes: defaults-hex path, null theme, undefined theme, per-token null, per-token absent, chains ×3, purity ×2, font trap, synthetic self-ref guard, all-null ×2 | ✅ extracted `firstNonNullish`; 14/14 still green |
| 2.1/2.2 | `src/templates/registry.test.ts` (5 cases) | Unit | ✅ 75/75 | ✅ `Cannot find module './basic-event-v1/compose'` | ✅ 5/5 after compose modules created | ✅ parity asserted both directions + adapters≡renderOrder per template (`it.each` ×2) + wrap callable | ➖ None needed |
| 3.1/3.2 | `src/invitations/renderer/InvitationRenderer.test.ts` (+2 blocks) | Unit | ✅ born-green pins written & passed BEFORE rewrite (approval-testing per strict-tdd.md) | ➖ N/A — born-green regression guards by task definition (true RED lived in 1.1/2.1); null-contract suite survived rewrite untouched | ✅ 11/11 post-rewrite incl. distinct-FC-per-id over registry keys | ✅ dispatch iterates all registered ids dynamically + explicit unknown-id nulls (`basic-event-v2`, `editorial-calida-v2`) | ✅ stable module-scope FC identity preserved |
| 4.1–4.5 | no new unit surface | RSC/ServerAction/client UI | ✅ suites green each commit | ➖ N/A — Server Actions/RSC untestable in node env (documented config.yaml limitation); type-level safety via tsc (Record<SectionId,…>, TemplateEntry union) | ✅ gates green | ➖ covered by 2.1 parity guard + tsc | ➖ mechanical sweep |
| 5.1 | existing suites | client component | ✅ | ➖ N/A (no testable pure surface; deletion is structural) | ✅ gates green | ➖ grep: zero references to deleted path | ➖ atomic repoint+delete in one commit |
| 6.1 | built-CSS scan (node env cannot assert CSS) | build artifact | ✅ | ➖ | ✅ see Final Gate assertions | ➖ | ➖ |
| 7.1 | grep invariant + suites | RSC page | ✅ | ➖ | ✅ | ✅ grep audit: remaining id-literal hits are import paths / design-D3 COMPOSES record / tasks-mandated seed fallback — zero lookup/label/fallback literals outside templates+enum | ➖ |
| 8.1–8.3 | final gate | docs/build | — | ➖ | ✅ full gate green | ➖ | ➖ |

**Test totals**: 20 new tests written (14 themeVars + 5 registry + 2 renderer dispatch blocks... net file counts: 14 + 5 + renderer suite 9→11). Suite went **61 → 81 tests, all passing** (10 files). Approval-style pins for the renderer refactor were written and verified green BEFORE the rewrite.

## Final Gate (task 8.3)

- `pnpm test`: 81/81 across 10 files ✅
- `pnpm lint`: clean ✅
- `pnpm tsc --noEmit`: clean ✅
- `pnpm build`: success, all 6 routes compiled ✅
- Built-CSS assertions (.next/static/chunks/*.css on feature branch):
  - `.template-editorial-calida{background:var(--bg-primary);color:var(--text-main)}` — consumption only ✓
  - zero declarations of `--brand-primary` and `--invitation-primary/-secondary/-font` ✓
  - zero self-referencing declarations among change-owned vars (incl. `--font-serif`, `--font-sans-editorial`) ✓

### Markup byte-identity argument (defaults path)

Element tree/classes unchanged: compose adapters emit exactly the previous JSX calls in renderOrder order; keyed `Fragment`s add no DOM nodes; wrapper divs/classes identical (basic: `bg-background text-foreground`; editorial: `.template-editorial-calida` > `<Reveal/>`(null-rendering) > `#invitation-content`). Computed visuals identical on defaults: `themeVars(defaultTheme, defaultTheme, EDITORIAL_THEME_VARS)` output is test-pinned to exactly the hexes the old stylesheet declared (#F7F5F0 #FFFFFF #3B2E2B #6E5A44 #4A5D36 #D4AF37 #6B1D2F #F8E2E2 + font slot), CSS hex matching is case-insensitive, and Tailwind opacity modifiers/color-mix resolve identically against runtime-injected vs stylesheet-declared vars (exploration §A). Legitimate DOM deltas are spec-mandated only: editorial wrapper gains the injected inline style object; basic wrapper loses three dead style attrs with zero consumers.

## Actual Δlines vs Forecast

| Scope | Forecast | Actual |
|---|---|---|
| Implementation gross (add+del, src+docs, excl. bookkeeping commit) | ~450–540 | **~655** (491+/164-) |
| — tests portion | ~130–150 | ~181 |
| Production-net | ≈330–380 | **~293 net** (deletions ran heavier than estimated: compat file −24 whole-file, renderer −79, css −12, fallbacks −18) |

Overshoot driver: contract-documentation comments (~70 lines: ADR/design cross-references in themeVars.ts, compose modules, renderer) — deliberate reviewer-guidance cost under an approved exception. The SDD bookkeeping commit (`b3e7401`, +1756/−36) is process artifacts, not product code — recommend verify/orchestrator decide whether it rides the PR or lands separately.

## Deviations from Design

1. **`ComposeCtx`/`TemplateCompose` types added to `registry.ts` during Phase 2** (design/task text places them in task 3.2): compose modules (Phase 2) need them before the renderer exists. Type-only additions; data-only rule intact.
2. **`TemplateCompose` made generic** (`TemplateCompose<SectionId extends string = string>` vs design's concrete `Record<SectionId,…>` sketch): the two templates have distinct SectionId unions; the generic makes adapter completeness compiler-enforced per template while keeping renderer's `Record<TemplateId, TemplateCompose>` assignable.
3. **Renderer builds components once at module scope** (`RENDERERS` from `COMPOSES`) instead of constructing inside `getRenderer`: preserves the old switch's stable FC identity so the editor preview (Zustand re-renders per keystroke) never remounts RSVP form state.
4. **Keyed Fragments around mapped children**: prevents missing-key dev warnings for array children without adding DOM nodes (byte-identical output).
5. **One scoped eslint-disable in EditorClientWrapper** (`react-hooks/static-components` at the JSX usage site): rule heuristic can't see that `getRenderer` returns module-cached components; repo precedent uses the same disable in `[slug]/page.tsx`.
6. **themeVars return cast** stays `vars as CSSProperties` (production compiles clean); tests read custom props through a typed `readVars()` helper since custom properties aren't known keys of `React.CSSProperties`.

## Issues Found / Risks for Verify

1. **PRE-EXISTING (on main, untouched): emitted `:root,:host{--font-sans:var(--font-sans)}`** in built CSS, originating from `@theme inline { --font-sans: var(--font-sans) }` (globals.css L10). Verified identical emission when building `main`. It IS a genuine self-referencing declaration in output — but removing it requires rewiring the font theme key (`@apply font-sans` depends on it), i.e., an unspecced global-font change → left out per scope discipline. Flagging because proposal Success Criteria says "zero self-referencing custom properties"; this one artifact predates and survives the change. Candidate follow-up: `--font-sans: var(--font-geist-sans)`.
2. **Playfair cascade watchpoint (per tasks.md)**: code-side correctness confirmed — both cycles deleted, `--font-serif` never redefined by app CSS, next/font chain intact (layout.tsx untouched), and unlayered next/font class on `<html>` outranks `@layer theme`'s generic serif stack per cascade-layer rules. Visual confirmation remains a verify-phase watchpoint (node env cannot assert CSS).
3. **Lint gate discipline**: two commits initially landed before lint failures were noticed (unused-disable then wrong-site suppression); both were fixed by resetting my own unpushed local commits — final history has every work unit gate-green at commit time. Lesson recorded: run `pnpm lint` as a hard gate (not piped-through) between edit and commit.
4. **EditorClientWrapper label + preview edits span tasks 4.4/5.1 in one file**: phase boundary kept commit-safe by sequencing (4.4 kept compat import alive; 5.1 swapped import + render + deleted file atomically).

## Remaining Tasks

None in apply scope. Next: sdd-verify.
