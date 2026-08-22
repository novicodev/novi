# Apply Progress: novi-landing-editorial — PR1 Foundations

**Slice**: 1 of 3 (PR1 — Foundations, base main per tasks.md Chain strategy)
**Mode**: Strict TDD (resolved active: `openspec/config.yaml` `strict_tdd: true`, vitest runner present)
**Delivery**: 3 chained PRs, chain_strategy=stacked-to-main (user-resolved)
**Status**: ✅ **RUN 2 COMPLETE — all 8 Phase-1 tasks done; branch `feat/landing-pr1-foundations` left checked out (no push, no merge)**

---

## Blocker B1 — ✅ RESOLVED (2026-08-22, run 2)

Main was advanced to **ffb0079** ("Merge pull request #7 from novicodev/feat/personalization-step-1"), which carries commit c155be8 and therefore the post-step-1 baseline every design/tasks line number was authored against. Verified on the fresh branch before any code: globals.css L10 self-cycle present, neighbors at L132–198, zero hexes outside data-URIs. Resolution option A (land prerequisite first) executed by user/orchestrator; slice re-launched per plan. Original blocker evidence retained below for the audit trail.

<details>
<summary>Original run-1 blocker record (resolved)</summary>

The binding instruction said "Create branch feat/landing-pr1-foundations off main", but `main` (78db08b) did not contain c155be8 (`fix(templates): drop stylesheet token block…`) — that fix lived only on `feat/personalization-step-1`. On that old main, after ALL of tasks 1.1–1.6, `pnpm test` would still fail permanently: L134–142 hexes inside `.template-editorial-calida` (case 4 unfixable — block byte-untouchable) and L143 `--font-serif: var(--font-serif)` (case 1 + 2a unfixable). Expanding PR1 to carry c155be8 was rejected (slice purity + R2 "Neighbors untouched"). No code/test/branch was produced in run 1.

</details>

---

## Run 2 (2026-08-22): PR1 Foundations implementation

### Task checklist state

| Task | State | Evidence |
|------|-------|----------|
| 1.1 Contract suite RED-first (cases 1,2a,2b,3,4,6,7 — case 5 deferred to PR3 per orchestrator scope) | ✅ | RED run: exactly 3 failed / 6 passed — case 1 named `--font-sans: var(--font-sans)`; case 2b got 0 expected 1; case 4 got 0-inside (<4). Guards green as forecast: 2a ×2, 3, 6, 7 |
| 1.2 Font swap in layout.tsx | ✅ | −`Geist` −`DM_Sans`; +Instrument_Sans(`--font-sans`, 400/500/600/700, swap); +Instrument_Serif(`--font-instrument-serif`, italic 400, swap); Geist_Mono kept; `lang="en"`→`"es"` |
| 1.3 Token scoping in globals.css | ✅ | L10 self-cycle deleted; `@theme inline --font-display: var(--font-instrument-serif)` added; `.landing {--ivory/--ink/--muted-warm/--line}` + bg/color rules = only hexes in file; neighbors byte-untouched (diff verified) |
| 1.4 page.tsx static RSC shell | ✅ | metadata es_ES title/description/openGraph; zero DB reads (build proves `/` prerendered ○ Static); `.landing overflow-x-hidden` root; Wordmark header; verbatim claim + kicker static heading; 3 semantic placeholder sections (StorySteps/Gallery/Cta slots for PR2/PR3 wiring — no dead imports); `<Reveal />` mounted once; no `js-ready` |
| 1.5 Wordmark.tsx | ✅ | "NOVI" uppercase, font-bold(700), tracking-[0.42em], compensating -mr, text-only, server component |
| 1.6 Gate | ✅ | pnpm test 99/99 · lint 0 · tsc 0 · build ✓ · neighbors diff clean · `src/templates/**` untouched (0 files in diff) |
| 1.7 ADR-0003 | ✅ | `docs/adr/0003-scoped-token-injection-non-template-surfaces.md` — taxonomy, enforcement, font-var ownership table (incl. dead vars), js-ready exclusion, html:has() precedent noted-not-adopted, alternatives, Related |
| 1.8 Doc fixes #3+#4 | ✅ | README Core Decisions += ADR-0002 bullet (backfill) + ADR-0003 bullet; ADR-0002 Related += ADR-0003 cross-ref line |

### TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 1.1–1.3 | `src/components/landing/source-contracts.test.ts` | Source-contract (unit/fs) | ✅ 81/81 pre-existing suite green on fresh branch | ✅ Written & executed: 3 failed / 6 passed, exactly cases 1+2b+4 | ✅ 9/9 after layout+globals edits | ✅ Multi-assertion guards (2a/2b split; case 4 both bounds; case 7 directive scan); case 5 intentionally absent (PR3) | ➖ None needed |
| 1.4 | `src/app/page.test.tsx` | SSR-render unit (`renderToStaticMarkup`; integration/jsdom layer unavailable per config.yaml) | N/A (page.test new; redirect had no tests) | ✅ 7 failed (missing module + missing behavior) | ✅ 7/7 after rewrite | ✅ 7 cases: root scope, wordmark, claim, kicker, ≥4 data-reveal, og locale es_ES, title/description present | ✅ Claim assertion made markup-independent (tag-stripped) so PR2's serif-italic `<em>` accent can't hide drift |
| 1.5 | `src/components/landing/wordmark.test.tsx` | SSR-render unit | N/A (new file) | ✅ 2 failed (module not found) | ✅ 2/2 | ✅ 2 cases: exact "NOVI" text node + negative (no svg/img icon) | ➖ None needed |

Test summary: **18 tests written** (9 contract + 7 page + 2 wordmark), **18 passing**, layers: unit/source-contract only (integration/E2E unavailable — documented). Pure functions created: fs-scan helpers in the contract suite.

### Deviations from design

- **None functional.** Two test-mechanics refinements, documented:
  1. Contract guards for `js-ready` (case 3) and `"use client"` (case 7) strip JS comments before scanning — doc comments legitimately mention these terms (e.g. page.tsx warns future editors about the scroll-lock trap), and the contracts target executable occurrences, not prose.
  2. Component behavior tested via `react-dom/server.renderToStaticMarkup` (node env; @testing-library unavailable per testing capabilities). Class assertions limited to spec-level contracts (`.landing` token scope, `data-reveal` presence) — no styling-utility assertions.
- Reveal's runtime IntersectionObserver behavior is not unit-testable here (documented unavailable layer) — covered by task 4.1/4.2 manual pass.

### Budget note (deviation to surface at verify/review)

Slice diff vs main = **425 insertions / 15 deletions (~440 changed lines)** — ~10% over the ≤400 review budget. Breakdown: mandated TDD tests 228 lines, doc-review-mandated docs 89, actual source delta ≈123 (matches the ~120–160 forecast, which counted source only). No content was cut: tests are the strict-TDD hard gate and the docs are approved doc-review fixes assigned to this slice by tasks.md. Recommend reviewers treat test/doc mass accordingly; flagging for sdd-verify.

### Commits (branch `feat/landing-pr1-foundations`, off main ffb0079)

| Hash | Message |
|------|---------|
| d7e668a | feat(landing): repair font cycle, scope brand tokens, add source-contract suite |
| ef93f46 | feat(landing): replace root redirect with static editorial shell |
| 6f007de | docs(adr): record scoped token injection for non-template surfaces |
| (this commit) | chore(sdd): mark novi-landing-editorial PR1 tasks complete and record apply-progress |

### Gate results (final)

- `pnpm test` → ✅ 13 files / **99 passed** / 0 failed (baseline 81 → +18)
- `pnpm lint` → ✅ exit 0
- `pnpm tsc --noEmit` → ✅ exit 0
- `pnpm build` → ✅ compiled; route `/` prerendered **○ (Static)** — cacheable RSC confirmed (R1)
- `src/templates/**` diff → 0 files (invitation-template boundary respected; dangling Geist literal kept as-is by declaration)
- Untouched by design: `public/moodboard.html` (untracked; snapshot+deletion is PR3), EditorClientWrapper L654 placeholder (PR3), next-env.d.ts dev noise (not committed)

### Remaining (next slices)

- [ ] PR2 (base = this branch): hero crossfade CSS + HeroCollage/minis/GalleryGrid + wire placeholders (tasks 2.1–2.6)
- [ ] PR3 (base = PR2): StorySteps/ClosingCta + moodboard snapshot→delete (case 5 RED→GREEN) + editor placeholder fix + README routing tree (tasks 3.1–3.9)
