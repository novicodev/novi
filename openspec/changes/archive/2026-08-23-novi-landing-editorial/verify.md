# Verification Report: novi-landing-editorial — PR1 Foundations

**Change**: novi-landing-editorial
**Slice**: PR1 Foundations (branch `feat/landing-pr1-foundations`, commits d7e668a..7c9029f)
**Mode**: Strict TDD (strict_tdd=true, vitest runner)
**Date**: 2026-08-22

---

## Completeness

| Metric | Value |
|--------|-------|
| PR1 tasks total | 8 |
| PR1 tasks complete | 8 |
| PR1 tasks incomplete | 0 |

---

## Build & Tests Execution

### `pnpm test`

**Result**: ✅ 13 files / **99 passed** / 0 failed (baseline 81 → +18 new)

```text
 RUN  v4.1.11 /home/emflocar/novi

 Test Files  13 passed (13)
      Tests  99 passed (99)
   Duration  577ms
```

### `pnpm lint`

**Result**: ✅ exit 0, no errors or warnings

```text
$ eslint
(no output)
```

### `pnpm tsc --noEmit`

**Result**: ✅ exit 0, no type errors

### `pnpm build`

**Result**: ✅ Compiled successfully; route `/` prerendered **○ (Static)** — cacheable RSC confirmed

```text
Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /[slug]
├ ○ /admin
├ ƒ /admin/events
└ ƒ /admin/events/[id]/edit

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

---

## TDD Compliance

| Check | Result | Details |
|-------|--------|---------|
| TDD Evidence reported | ✅ | Found in apply-progress "TDD Cycle Evidence" table |
| All tasks have tests | ✅ | 3/3 test-writing tasks have test files (source-contracts, page.test, wordmark.test) |
| RED confirmed (tests exist) | ✅ | 3/3 test files verified to exist and contain meaningful assertions |
| GREEN confirmed (tests pass) | ✅ | 99/99 tests pass on execution |
| Triangulation adequate | ✅ | 18 test cases across 3 files; contract suite has 9 assertions, page has 7, wordmark has 2 |
| Safety Net for modified files | ✅ | apply-progress reports 81/81 pre-existing suite green before changes |

**TDD Compliance**: 6/6 checks passed

### TDD Cycle Evidence (cross-referenced with apply-progress)

| Task | RED | GREEN | Triangulate | Safety Net |
|------|-----|-------|-------------|------------|
| 1.1–1.3 (contracts) | ✅ 3 failed / 6 passed (cases 1,2b,4 RED as forecast) | ✅ 9/9 after fixes | ✅ Multi-assertion guards | ✅ 81/81 baseline |
| 1.4 (page.tsx) | ✅ 7 failed | ✅ 7/7 | ✅ 7 cases covering root scope, wordmark, claim, kicker, data-reveal, og locale, title/desc | N/A (new file) |
| 1.5 (Wordmark) | ✅ 2 failed | ✅ 2/2 | ✅ 2 cases: exact text + negative icon check | N/A (new file) |

---

## Test Layer Distribution

| Layer | Tests | Files | Tools |
|-------|-------|-------|-------|
| Unit (source-contract / fs scan) | 9 | 1 | vitest + node:fs |
| Unit (SSR render) | 9 | 2 | vitest + react-dom/server |
| Integration | 0 | 0 | @testing-library not available (documented in config) |
| E2E | 0 | 0 | not available |
| **Total** | **18** | **3** | |

**Note**: Integration/E2E layers unavailable per project testing capabilities. SSR-render unit tests are the appropriate layer for static RSC components. Manual visual pass deferred to Phase 4 acceptance.

---

## Assertion Quality

**Assertion quality**: ✅ All assertions verify real behavior

- No tautologies found
- No ghost loops
- No assertions without production code calls
- No smoke-test-only patterns (every test asserts specific behavioral content)
- No mock-heavy tests (0 mocks across all 3 files)
- Comment-stripping in contract guards is documented and justified (prose mentions vs executable occurrences)

---

## Spec Compliance Matrix

### R1 — Root Route Serves the Editorial Landing

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Landing replaces redirect | `page.test.tsx > root div carries .landing` | ✅ COMPLIANT | page.tsx renders `<div className="landing overflow-x-hidden">` with content; build shows `/` as ○ Static |
| Static metadata overrides root for / | `page.test.tsx > exports es_ES openGraph` + `declares own title and description` | ✅ COMPLIANT | metadata exported with title/description/openGraph locale=es_ES; no DB reads |
| Document language Spanish | (build evidence) | ✅ COMPLIANT | layout.tsx L53: `lang="es"` |
| Admin intact and Inicio lands on landing | (build evidence) | ✅ COMPLIANT | Build shows /admin, /admin/events, /admin/events/[id]/edit all present; no admin files in diff |

### R2 — Scoped Brand Token Contract

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Tokens scoped to .landing | `source-contracts.test.ts > case 4` | ✅ COMPLIANT | globals.css L137–145: `.landing { --ivory/--ink/--muted-warm/--line }` + bg/color rules |
| Published invitations unaffected | (static evidence) | ✅ COMPLIANT | :root block L51–84 unchanged oklch tokens; .landing vars don't bleed |
| Hex confinement holds | `source-contracts.test.ts > case 4` | ✅ COMPLIANT | 4 hexes inside .landing (L138–141), 0 outside; perl scan confirms |
| Neighbors untouched | (diff evidence) | ✅ COMPLIANT | .template-editorial-calida* L152–182, [data-reveal] L185–204, scroll-lock L207–213 all byte-intact |

### R3 — Document Base Typography Repair

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Cycle repaired, base font resolves | `source-contracts.test.ts > case 1` | ✅ COMPLIANT | L10 `--font-sans: var(--font-sans)` deleted; 0 self-references remain (perl scan clean) |
| Instrument Serif isolated from Playfair | `source-contracts.test.ts > case 2a + 2b` | ✅ COMPLIANT | `variable:"--font-serif"` ×1 (Playfair L36); `variable:"--font-instrument-serif"` ×1 (Instrument Serif L23); `@theme inline --font-display` alias L12 |
| Removals verified | (static evidence) | ✅ COMPLIANT | No `Geist` or `DM_Sans` imports; `Geist_Mono` present L3/L30–33 → `--font-mono` |

### R4 — Hero Collage Crossfade (PR2 scope)

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Crossfade runs without JS | — | ⏳ DEFERRED | PR2 task 2.1 |
| Reduced motion shows one state | — | ⏳ DEFERRED | PR2 task 2.1 |
| Claim verbatim and static kicker | `page.test.tsx > shows verbatim hero claim` + `keeps kicker static` | ✅ COMPLIANT | Claim "Tu evento merece algo especial desde el principio." present verbatim; kicker "la marca permanece" present static |
| No horizontal overflow on mobile | — | ⏳ DEFERRED | PR2 task 2.3 (overflow guards) |

### R5 — Section Composition

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Section order respected | `page.test.tsx > root div carries .landing` | ✅ PARTIAL | PR1 shell: header(Wordmark) → main(hero → 3 placeholder sections). PR2/PR3 will fill placeholders |
| Wordmark spaced caps | `wordmark.test.tsx > renders "NOVI"` + `ships no icon` | ✅ COMPLIANT | Wordmark.tsx: "NOVI" uppercase, font-bold, tracking-[0.42em], no svg/img |
| Story steps editorial layout | — | ⏳ DEFERRED | PR3 task 3.4 |
| Irregular gallery collapses | — | ⏳ DEFERRED | PR2 task 2.4 |
| Closing CTA targets admin events | — | ⏳ DEFERRED | PR3 task 3.5 |

### R6 — Zero Client JS Beyond Shared Reveal

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Server-only components | `source-contracts.test.ts > case 7` | ✅ COMPLIANT | Zero `"use client"` directives under src/components/landing/** (comments stripped before scan) |
| Never js-ready on landing | `source-contracts.test.ts > case 3` | ✅ COMPLIANT | `js-ready` absent from landing sources (only in a doc comment warning future editors) |
| Reveals reuse shared primitive | `page.test.tsx > marks every section with data-reveal (>=4)` | ✅ COMPLIANT | `<Reveal />` mounted once (L27); data-reveal on ≥4 sections (header + 4 sections) |

### R7 — Moodboard Snapshot Then Deletion (PR3 scope)

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Snapshot precedes deletion | — | ⏳ DEFERRED | PR3 task 3.2 |
| Public asset gone | — | ⏳ DEFERRED | PR3 task 3.2; `public/moodboard.html` correctly still exists at PR1 |

### R8 — Source-Contract Guard Suite

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Case 1: Self-reference guard | `source-contracts.test.ts > case 1` | ✅ COMPLIANT | Regex scan, 0 matches after L10 deletion |
| Case 2a: Font ownership (--font-serif) | `source-contracts.test.ts > case 2a` | ✅ COMPLIANT | Playfair ×1, globals.css 0 declarations |
| Case 2b: Instrument Serif isolation | `source-contracts.test.ts > case 2b` | ✅ COMPLIANT | Exactly 1 assignment, 0 redeclarations |
| Case 3: js-ready forbidden | `source-contracts.test.ts > case 3` | ✅ COMPLIANT | 0 offenders |
| Case 4: Hex confined | `source-contracts.test.ts > case 4` | ✅ COMPLIANT | ≥4 inside, 0 outside |
| Case 5: Moodboard absent | — | ⏳ DEFERRED | Correctly deferred to PR3 (tasks.md line 59) |
| Case 6: TemplateIdSchema intact | `source-contracts.test.ts > case 6` | ✅ COMPLIANT | Deep-equals ["basic-event-v1","editorial-calida-v1"] |
| Case 7: Landing purity | `source-contracts.test.ts > case 7` | ✅ COMPLIANT | 0 "use client" directives |

**Compliance summary**: 20/20 PR1-scoped scenarios compliant; 7 scenarios correctly deferred to PR2/PR3 per tasks.md

---

## Correctness (Static Evidence)

| Requirement | Status | Notes |
|------------|--------|-------|
| R1: Root route landing | ✅ Implemented | Static RSC, metadata es_ES, no redirect, no DB reads |
| R2: Scoped tokens | ✅ Implemented | .landing block with 4 vars, hex confinement, neighbors intact |
| R3: Font repair | ✅ Implemented | Instrument Sans/Serif wired, Geist/DM_Sans removed, cycle fixed |
| R4: Hero crossfade | ⏳ PR2 | Static claim/kicker present; animation CSS deferred |
| R5: Section composition | ✅ Partial | Wordmark ✅; placeholders for PR2/PR3 sections |
| R6: Zero client JS | ✅ Implemented | Server-only, Reveal primitive, no js-ready |
| R7: Moodboard removal | ⏳ PR3 | Correctly untouched in PR1 |
| R8: Contract suite | ✅ Implemented | 6/7 cases green; case 5 deferred to PR3 |

---

## Coherence (Design)

| Decision | Followed? | Notes |
|----------|-----------|-------|
| D2: .landing-scoped tokens | ✅ Yes | Exact property list matches design; --muted-warm naming correct |
| D3: Font loading + cycle repair | ✅ Yes | Instrument_Sans(--font-sans, 400–700, swap) + Instrument_Serif(--font-instrument-serif, italic, swap); L10 deleted; @theme inline --font-display alias |
| D4: Component architecture | ✅ Yes | Wordmark is hand-built presentational JSX; no template imports |
| D5: Page assembly | ✅ Yes | Static RSC, metadata es_ES, .landing root, Reveal mounted once |
| ADR-0003 taxonomy | ✅ Yes | Standalone ADR created; font-var ownership table included |
| Dangling Geist literal kept | ✅ Yes | src/templates/** untouched (0 files in diff) |
| Prefixed keyframe names | ✅ N/A | Keyframes are PR2 scope; no keyframes added in PR1 |

---

## Doc-Review Fixes Verification

| Fix # | Required Location | Status | Evidence |
|-------|-------------------|--------|----------|
| #3 | README Core Decisions: ADR-0003 bullet + ADR-0002 backfill | ✅ Landed | README L28: ADR-0002 bullet; L29: ADR-0003 bullet |
| #4 | ADR-0002 Related: cross-ref to ADR-0003 | ✅ Landed | docs/adr/0002 L68: `ADR-0003: docs/adr/0003-...` cross-ref line |
| #7 | Create ADR-0003 | ✅ Landed | docs/adr/0003-scoped-token-injection-non-template-surfaces.md (86 lines) |

---

## Scope Discipline

| Constraint | Status | Evidence |
|------------|--------|----------|
| `src/templates/**` diff = 0 files | ✅ PASS | `git diff --stat main..HEAD -- src/templates/` → empty |
| No "use client" in src/components/landing/ | ✅ PASS | Only in doc comments (stripped by test guard) |
| No html.js-ready added to landing | ✅ PASS | Only in doc comment warning (stripped by test guard) |
| public/moodboard.html untouched | ✅ PASS | File still exists (deletion is PR3) |
| EditorClientWrapper.tsx untouched | ✅ PASS | L654 placeholder fix is PR3 |

---

## Declared Visible Changes

| Change | Status | Evidence |
|--------|--------|----------|
| Base font → Instrument Sans app-wide | ✅ Implemented | layout.tsx L12–17; globals.css L128 `font-sans`; L10 cycle deleted |
| `<html lang="es">` | ✅ Implemented | layout.tsx L53 |
| / redirects removed | ✅ Implemented | page.tsx renders landing content; build shows ○ Static |

---

## ADR Verification

| Check | Status | Evidence |
|-------|--------|----------|
| ADR-0003 exists | ✅ | `docs/adr/0003-scoped-token-injection-non-template-surfaces.md` (86 lines) |
| ADR-0003 Status=Accepted | ✅ | L3 |
| ADR-0003 has taxonomy | ✅ | L28–35: wrapper-injected + named non-template surface blocks |
| ADR-0003 has font-var ownership table | ✅ | L51–62: full table including dead vars |
| ADR-0003 has Related → ADR-0002 | ✅ | L82–84 |
| ADR-0002 Related has cross-ref to ADR-0003 | ✅ | L68 |

---

## Changed File Coverage

Coverage analysis skipped — no coverage tool detected in project config.

**Note**: Source-contract tests provide file-level drift detection (fs-based scans of globals.css, layout.tsx, landing components). SSR-render tests cover page.tsx and Wordmark.tsx markup output.

---

## Quality Metrics

**Linter**: ✅ No errors (exit 0)
**Type Checker**: ✅ No errors (exit 0)

---

## Budget Transparency

| Category | Lines (add/del) | Notes |
|----------|-----------------|-------|
| Source code | 108 + / 15 − = 123 | Matches forecast ~120–160 |
| Tests | 228 + / 0 − = 228 | Strict TDD mandate (18 new tests) |
| Docs (ADR + README) | 89 + / 0 − = 89 | Doc-review fixes #3/#4/#7 |
| SDD artifacts (apply-progress + tasks) | 162 + / 0 − = 162 | Pipeline metadata |
| **Total (excl. SDD artifacts)** | **425 + / 15 − = 440** | ~10% over ≤400 budget |

**Verdict on budget**: The ~40-line overrun vs the ≤400 review budget is **JUSTIFIED** — 228 lines are strict-TDD-mandated tests (non-negotiable under `strict_tdd: true`) and 89 lines are doc-review fixes assigned to this slice by tasks.md. The actual source delta (123 lines) is within the forecast range. Reviewers should treat test/doc mass as infrastructure, not feature bloat.

**WARNING** (not blocking): Total diff including SDD pipeline artifacts is 602 lines. Recommend reviewers focus on the 123 source lines + 89 doc lines as the substantive review surface; tests are machine-verifiable contracts.

---

## Issues Found

### CRITICAL

None.

### WARNING

1. **Budget overrun ~10%** (440 vs ≤400 excl. SDD artifacts). Justified by strict TDD mandate + doc-review assignments. No content was cut. Flag for reviewer awareness.

### SUGGESTION

1. **Claim accent not yet italic**: PR1 page.tsx L41 renders the claim as plain text. The spec requires serif-italic accent on "algo especial" — this is correctly deferred to PR2 (HeroCollage wraps it in `<em>`). The page.test.tsx assertion is markup-independent (tag-stripped) so it won't mask the drift when PR2 adds the accent. ✅ Good forward-compatibility design.

2. **Placeholder sections are empty**: PR3 sections (StorySteps, Gallery, CTA) are empty `<section>` elements with aria-labels. This is correct for PR1 (they are PR2/PR3 deliverables) but the page has 3 empty semantic regions that produce no visible content. Acceptable for a foundations slice.

---

## Verdict

### **PASS WITH WARNINGS**

PR1 Foundations is complete and compliant with all PR1-scoped spec requirements, design decisions, and doc-review fixes. All 8 tasks done. All gates green (test 99/99, lint 0, tsc 0, build ○ Static). TDD cycle verified (RED→GREEN documented and reproducible). Scope discipline holds (src/templates untouched, no client directives, no js-ready). ADR-0003 + cross-refs landed. The only warning is the ~10% budget overrun which is fully justified by the strict TDD + doc-review mandates.

**Proceed to PR2** (Hero Collage + Gallery, tasks 2.1–2.6).

---

## Next Recommended Action

Apply PR2: Hero Collage + Gallery (base = `feat/landing-pr1-foundations`). Tasks 2.1–2.6 per tasks.md. Key deliverables:
- Crossfade CSS (landing-swap / landing-swap-back keyframes, reduced-motion)
- minis.tsx (4 hand-built universe compositions)
- HeroCollage.tsx (claim with serif-italic accent, grid, layers)
- GalleryGrid.tsx (12-col irregular, monochrome gradients only)
- Wire into page.tsx placeholders
- Gate: full suite + lint + tsc + build green

---

<!-- ══════════════════════════════════════════════════════════════════ -->
<!-- Everything below is the FULL-CYCLE verification (PR1+PR2+PR3+P4).  -->
<!-- The PR1 report above is preserved verbatim as historical record.   -->
<!-- ══════════════════════════════════════════════════════════════════ -->

# Verification Report: novi-landing-editorial — FULL CYCLE

**Change**: novi-landing-editorial
**Scope**: all slices — PR1 Foundations + PR2 Hero/Gallery + PR3 Story/CTA/Cleanup + Phase-4 acceptance, re-verified at final state
**Branch**: `feat/landing-pr3-story-cta-cleanup` (commits d7e668a..3005875, stacked over main ffb0079)
**Mode**: Strict TDD (strict_tdd=true, vitest v4.1.11)
**Date**: 2026-08-23 · **Verifier**: sdd-verify (full-cycle pass; read-only)

---

## Completeness

| Metric | Value |
|--------|-------|
| Tasks total (Phases 1–4) | 27 |
| Tasks complete | 27 (all `[x]` in tasks.md) |
| Tasks incomplete | 0 |
| Test cross-check | 81 pre-change baseline + 18 (PR1) + 14 (PR2) + 12 (PR3) + 4 (P4) = **129** = executed suite size ✓ arithmetic closes exactly |

---

## Gates (executed during this verification — exact results)

### `pnpm test`
✅ **Test Files 21 passed (21) · Tests 129 passed (129)** · Duration ~853ms
```text
 RUN  v4.1.11 /home/emflocar/novi
 Test Files  21 passed (21)
      Tests  129 passed (129)
```

### `pnpm lint` → ✅ exit 0 (`eslint`, no output)
### `pnpm tsc --noEmit` → ✅ exit 0

### `pnpm build`
✅ Compiled successfully in 423ms; TypeScript clean.
```text
Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /[slug]
├ ○ /admin
├ ƒ /admin/events
└ ƒ /admin/events/[id]/edit
○  (Static)  prerendered as static content     ← `/` cacheable RSC (R1) CONFIRMED
ƒ  (Dynamic)  server-rendered on demand
```

Independent post-build checks: prerendered `.next/server/app/index.html` ships `<html lang="es">`; zero moodboard references anywhere in production output (only stale `.next/dev/*` chunks and turbopack `.sst` cache — not deploy content).

---

## TDD Compliance (full cycle)

| Check | Result | Details |
|-------|--------|---------|
| TDD Evidence reported | ✅ | Per-phase "TDD Cycle Evidence" tables in apply-progress (PR2, PR3, P4); PR1 table verified in prior report |
| All tasks have tests | ✅ | 48 new tests across 10 new test files, all present on disk |
| RED confirmed (tests exist) | ✅ | 10/10 files verified: source-contracts, wordmark, minis, HeroCollage, GalleryGrid, StorySteps, ClosingCta, page.test, page.pr2/pr3, page.acceptance |
| GREEN confirmed (tests pass) | ✅ | 129/129 pass on verifier's own execution |
| Triangulation adequate | ⚠️ | Mostly yes (multi-case per behavior); two weak spots found — see Assertion Quality |
| Safety Net for modified files | ✅ | Documented baselines before each slice (99 → 113 → 125 → 129) |

**TDD Compliance**: 5/6 checks fully passed, 1 with warnings.

### Per-phase evidence table confirmation

| Phase | apply-progress claim | Verified against reality |
|-------|---------------------|--------------------------|
| PR1 contracts/page/wordmark | RED→GREEN, 99/99 | ✅ Files exist, cases green at final state; commit chain d7e668a→…→7c9029f on branch |
| PR2 keyframes/minis/Hero/Gallery | RED→GREEN, 113/113 (+14) | ✅ Contract case 5b (keyframes/layers/reduced-motion) + minis/HeroCollage/GalleryGrid/page.pr2 suites green; commit b653cc7 |
| PR3 case-5a snapshot/delete, StorySteps, CTA, wiring | RED→GREEN, 125/125 (+12) | ✅ Case 5a green (public file absent + snapshot reachable), StorySteps/ClosingCta/page.pr3 green; commits ca7115c→75f3f64→8180ce7 |
| P4 acceptance guards | approval-style, 129/129 (+4) | ✅ page.acceptance.test.tsx (lang=es, fetch-free page, moodboard src/public purge ×2) green; commit 9ed8bf0 |

### Test Layer Distribution

| Layer | Tests | Files | Tools |
|-------|-------|-------|-------|
| Source-contract / fs scan (unit) | 19 | 2 | vitest + node:fs (source-contracts 15, acceptance 4) |
| SSR-render unit | 17 | 6 | vitest + react-dom/server (wordmark 2, minis 2, HeroCollage 3, GalleryGrid 3, StorySteps 4, ClosingCta 3) |
| SSR-render integration | 12 | 3 | vitest + react-dom/server (page.test 7, page.pr2 2, page.pr3 3) |
| Integration (DOM) / E2E | 0 | 0 | not installed — documented tooling reality |
| **Total (this change)** | **48** | **11** | plus pre-existing 81 tests |

Coverage analysis skipped — no coverage tool detected in project config.

---

## Assertion Quality Audit (Step 5f)

| File | Line | Assertion | Issue | Severity |
|------|------|-----------|-------|----------|
| `src/components/landing/GalleryGrid.test.tsx` | 41–51 | `expect(html).toContain("md:span-5")` etc. | Implementation-detail coupling: asserts class-name STRINGS, not generated CSS. The asserted utilities are invalid Tailwind names that emit **zero CSS**, so this test masks a broken layout (see CRITICAL #1) | CRITICAL (as masker) |
| `src/components/landing/StorySteps.test.tsx` | 34–37 | `expect(html).toContain("italic")` | Substring satisfied by `"not-italic"` itself; claims "serif-italic accent" while runtime renders upright (see WARNING #1) | WARNING |

Everything else clean: no tautologies, no ghost loops, no smoke-only patterns, no mocks at all; `page.pr3.test.tsx` section-order uses real index ordering of five markers (behavioral); minis negative test scans comment-stripped source for template imports.

**Assertion quality**: 1 CRITICAL (masking), 1 WARNING.

---

## Spec Compliance Matrix (R1–R8, 32 scenarios)

### R1 — Root Route Serves the Editorial Landing

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Landing replaces redirect | `page.pr3.test.tsx > respects the R5 section order` + build | ✅ COMPLIANT | page.tsx L30–50 composes all five sections; no redirect; build shows `/` ○ Static |
| Static metadata overrides root for / | `page.test.tsx > exports es_ES openGraph` + `page.acceptance.test.tsx > zero data fetching` | ✅ COMPLIANT | metadata es_ES (title/description/openGraph) at page.tsx L9–20; fetcher regex scan = [] |
| Document language Spanish | `page.acceptance.test.tsx > lang="es"` | ✅ COMPLIANT | layout.tsx L53; prerendered HTML `<html lang="es">` independently confirmed |
| Admin intact and Inicio lands on landing | diff + grep + build | ✅ COMPLIANT | `(admin)` diff vs main = exactly 1 file (placeholder fix); `(admin)/layout.tsx` L23 `href="/"`; admin routes all present in build |

### R2 — Scoped Brand Token Contract

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Tokens scoped to .landing | `source-contracts.test.ts case 4` | ✅ COMPLIANT | globals.css L137–155: 4 brand vars + bg/color rules inside `.landing`; consumption via var() only |
| Published invitations unaffected | `case 6` + diff | ✅ COMPLIANT | :root oklch tokens byte-unchanged (diff touches none); `src/templates/**` diff = 0 files |
| Hex confinement holds | `case 4` brace-depth scan | ✅ COMPLIANT | All 10 raw hexes (4 brand + 6 mini-palette) inside `.landing`; 0 outside; ≥4 threshold met |
| Neighbors untouched | diff scan | ✅ COMPLIANT | Zero diff lines touching `.template-editorial-calida*`, `[data-reveal]`, or scroll-lock blocks |

### R3 — Document Base Typography Repair

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Cycle repaired, base font resolves | `case 1` | ✅ COMPLIANT | Old L10 self-reference deleted (globals.css now 199+/1− vs main; the 1− is that line); regex finds 0 self-references |
| Instrument Serif isolated from Playfair | `cases 2a + 2b` | ✅ COMPLIANT | `--font-serif` ×1 (Playfair, layout L36); `--font-instrument-serif` ×1 (L23), never redeclared; `@theme inline --font-display` alias at globals.css L12 |
| Removals verified | static + build | ✅ COMPLIANT | No `Geist`/`DM_Sans` imports in layout.tsx; `Geist_Mono` L30 kept → `--font-mono` (globals L10) resolves |

### R4 — Hero Collage Crossfade (Pure CSS)

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Crossfade runs without JavaScript | `case 5b` ×2 + SSR HTML | ✅ COMPLIANT (machine subset) | Prefixed keyframes landing-swap/-back (globals L164–174) consumed by `.hero-layer-a/b` at 7s ease-in-out infinite (L176–182); layers ship in SSR markup; animation is pure CSS ⇒ operates pre-hydration mechanically. Loop-timing eyeball remains in manual checklist |
| Reduced motion shows one state | `case 5b` media-query assertions | ✅ COMPLIANT (CSS presence) | globals L184–191: layer-b `display:none`, layer-a `animation:none`. OS-level behavior = manual checklist |
| Claim verbatim and static kicker | `HeroCollage.test.tsx` ×3 + `page.test.tsx` | ✅ COMPLIANT | Claim character-exact with `<em>` serif-italic accent on "algo especial" (HeroCollage L29–33); kicker static outside layers |
| No horizontal overflow on mobile | guards exist | ⚠️ PARTIAL | `overflow-x-hidden` root + `overflow-hidden` hero container + inset-bounded absolutes all present; **breakpoint snapped to md:=768px vs design ≤860px (declared deviation — see Verdict (a))**; browser confirmation pending manual checklist |

### R5 — Section Composition

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Section order respected | `page.pr3.test.tsx > full wiring case 3` | ✅ COMPLIANT | Index ordering NOVI < hero-layer-a < Cuéntanos < grid-cols-12 < href="/admin/events" |
| Wordmark spaced caps | `wordmark.test.tsx` ×2 | ✅ COMPLIANT | "NOVI" uppercase, font-bold, tracking-[0.42em] + compensating margin, no icon (Wordmark.tsx L9) |
| Story steps editorial layout | `StorySteps.test.tsx` ×4 | ✅ COMPLIANT* | 01/02/03 outlined numerals (`-webkit-text-stroke` generated in built CSS ✓), Cuéntanos→Creamos→Compártela, no cards/borders/shadows. *Italic-accent claim is wrong at runtime — see WARNING #1 (scenario text itself does not mandate italics, so scenario passes) |
| Irregular gallery collapses gracefully | `GalleryGrid.test.tsx > uneven spans` | ❌ **FAILING (runtime)** | **CRITICAL #1**: `span-12` / `md:span-5/4/3` are not valid Tailwind utilities (correct name is `col-span-*`). Build output contains ZERO span-N/col-span-N rules (while sibling classes from the same file — grid-cols-12, row-span-2, min-h-[150px] — DO generate). Net effect at every viewport: six cells auto-place one-per-column in a single row ≈1/12 width each; there is no irregular desktop composition and no mobile full-width collapse. Covering test passes only because it asserts the literal class strings |
| Closing CTA targets admin events | `ClosingCta.test.tsx` + `page.pr3.test.tsx` | ✅ COMPLIANT | Ink pill `rounded-full bg-[var(--ink)]` → `href="/admin/events"`; label "Crear mi invitación"; closing line present |

### R6 — Zero Client JS Beyond Shared Reveal

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Server-only components | `case 7` + grep | ✅ COMPLIANT | Zero executable `"use client"` under src/components/landing/** (only doc-comment mentions, comment-stripped by guard); sole client import is shared `<Reveal />` mounted once (page.tsx L34) |
| Never js-ready on landing | `case 3` | ✅ COMPLIANT | js-ready absent from all landing sources + page.tsx executable code; html.js-ready appears nowhere new (scroll-lock block unchanged) |
| Reveals reuse shared primitive | `page.test.tsx > data-reveal >=4` + CSS intact | ✅ COMPLIANT | Reveal imported from src/invitations/shared/components/Reveal (exists); data-reveal on header + 4 sections; `[data-reveal]`/`.is-visible` + reduced-motion reveal rule byte-intact (globals L368–387) |

### R7 — Moodboard Snapshot Then Deletion

| Scenario | Test | Result | Evidence |
|----------|------|--------|----------|
| Snapshot precedes deletion | `case 5a` + git | ✅ COMPLIANT | 415-line committed snapshot at openspec/changes/novi-landing-editorial/assets/moodboard-snapshot.html (commit ca7115c, same slice as deletion) |
| Public asset gone | `case 5a` + `acceptance ×2` + build scan | ✅ COMPLIANT | public/moodboard.html absent from disk & public/ listing; zero moodboard refs in production build output; archive-proof glob (dir-name contains change id) wired into guard |

### R8 — Source-Contract Guard Suite

All seven contract scenarios ✅ COMPLIANT — every case executes and passes at runtime (cases 1, 2a×2, 2b×2, 3, 4, 5a×2, 5b×4, 6, 7). Any drift fails `pnpm test`.

**Compliance summary: 31/32 scenarios compliant · 1 FAILING (R5 gallery spans — CRITICAL #1) · 3 machine-subset items carry open manual-checklist halves**

---

## Coherence (Design)

| Decision | Followed? | Notes |
|----------|-----------|-------|
| D1 pure-CSS crossfade, zero client islands | ✅ Yes | Keyframes prefixed, no timers/islands; claim static |
| D2 `.landing` token block | ✅ Yes (with declared PR2 extension) | Original 4 props exact incl. `--muted-warm` naming; PR2 added the 6 mini-palette hexes *inside* the block (declared deviation; hex guard keeps passing). Note: inv-photo also uses two `rgba()` glow literals (globals L272/L277) — outside the block but not hexes, so the letter of the confinement holds; they live on the sanctioned accent surface (minis) |
| D3 font wiring | ✅ Yes | Exact match to layout.tsx; dangling registry literal kept at `src/templates/basic-event-v1/theme.ts` L4 as declared; editor placeholder fixed to `"Georgia, serif"` |
| D4 component architecture | ✅ Yes, 2 deviations | Hand-built JSX, zero template imports/InvitationConfig coupling (guard-enforced). Deviations: alternating mechanism uses `md:[direction:rtl]` instead of flipped `.alt` order (**ruled equivalent — Verdict (c)**); StorySteps accents render upright due italic/not-italic conflict (WARNING #1) |
| D5 page assembly | ✅ Yes | Section order, metadata es_ES, Reveal once, overflow-x-hidden root, never js-ready |

---

## Doc-Review Fixes #1–#8 Disposition

| # | Fix | Assigned | Status | Evidence |
|---|-----|----------|--------|----------|
| 1 | README routing tree page.tsx line | PR3 | ✅ LANDED | README L57 |
| 2 | README L143 capabilities parenthetical | archive-sync | ✅ CORRECTLY DEFERRED | L143 still lists 4 caps — sdd-archive must refresh (add shared-primitives, template-editorial-calida, public-landing) |
| 3 | README Core Decisions ADR bullets | PR1 | ✅ LANDED | README L28 (ADR-0002 backfill) + L29 (ADR-0003) |
| 4 | ADR-0002 Related cross-ref | PR1 | ✅ LANDED | docs/adr/0002 L68 |
| 5 | template-editorial-calida prose delta | sdd-spec | ✅ DELTA MATCHES REALITY | Delta file drops DM Sans enumeration; layout.tsx has no DM_Sans import; Playfair MUST unchanged |
| 6 | invitation-template ADDED declaration delta | sdd-spec | ✅ DELTA MATCHES REALITY | Literal kept (theme.ts L4), placeholder `"Georgia, serif"` (EditorClientWrapper ~L654), TemplateIdSchema deep-equal via case 6 |
| 7 | Create ADR-0003 | PR1 | ✅ LANDED | docs/adr/0003-scoped-token-injection-non-template-surfaces.md (86 lines, Accepted) |
| 8 | Hygiene batch (README L47/L94, features README) | deferred | ✅ CORRECTLY DEFERRED | Untouched by design; future separate pass |

---

## Declared Visible Changes

| Change | Status | Evidence |
|--------|--------|----------|
| Base font → Instrument Sans app-wide | ✅ Mechanism verified | Cycle deleted + next/font class on `<html>` wins cascade; pixel-level confirmation rides manual checklist |
| Admin Inicio lands on `/` | ✅ | href="/" + `/` ○ Static (redirect loop structurally gone) |
| `<html lang="es">` | ✅ | Prerendered HTML inspected directly |
| Editor Fuente placeholder "Georgia, serif" | ✅ | Grep at EditorClientWrapper |

---

## Scope Discipline

| Constraint | Status | Evidence |
|------------|--------|----------|
| `src/templates/**` diff = 0 files | ✅ PASS | `git diff main...HEAD --name-status` contains no templates paths |
| `(admin)` = ONLY placeholder fix | ✅ PASS | Exactly 1 modified file, 1-line placeholder change |
| No `"use client"` under src/components/landing/ | ✅ PASS | Executable directives = 0 (doc comments stripped by guard) |
| No html.js-ready added anywhere new | ✅ PASS | Scroll-lock block byte-intact; landing sources clean |
| Working tree clean except build artifact | ✅ | Only `next-env.d.ts` (auto-generated, uncommitted) dirty |

---

## Deviation Verdicts (the three posed)

**(a) Breakpoints snapped to `md:`=768px vs design ≤860px (hero) / ≤720px (gallery) — ACCEPTABLE AS RECORDED DEVIATION.**
Tailwind's standard scale has no 860/720 steps; the snap was declared in PR2 apply-progress, JSDoc'd in both components, and the manual checklist explicitly says to eyeball AT 768px. The bands are narrow (hero collapses 92px later than design intent; gallery stacks 48px earlier). Not a must-fix — but it MUST be recorded in design/archive notes, and note it is currently moot for the gallery until CRITICAL #1 is fixed (no breakpoint behavior exists at all today).

**(b) Budget: cumulative diff vs 400/slice — INFORMATIONAL, consistent with precedent.**
Measured: PR1 602 total (≈440 excl. SDD artifacts, ~10% over — previously ruled justified); PR2 554 (~38% over; flagged in apply-progress; breakdown: 202 mandated test lines + ~150 CSS/doc-header mass); PR3 raw 726 but **415 lines are the committed moodboard snapshot artifact** → reviewable ≈270 (within budget — the earlier "~300" claim reconciles once the artifact is excluded); P4 77 test lines + SDD-artifact commit (~1470, pipeline metadata). Cumulative non-test source ≈588+/16−. No content was cut anywhere; overruns trace entirely to strict-TDD-mandated tests and declared artifacts. Record as reviewer-load note, not a concern.

**(c) Alternating layout via `md:[direction:rtl]` instead of grid `.alt` order — CLAIM HOLDS.**
Mechanically verified reasoning: `direction: rtl` reverses grid auto-placement column order (numeral column flips right), inner `md:[direction:ltr]` restores text direction for copy, numerals are Latin digits (bidi-safe). Same visual result as flipping source order, zero custom CSS. Accept as implementation substitution; recommend an archive note since the pattern is non-obvious.

---

## Issues Found

### CRITICAL

1. **GalleryGrid spans are dead utilities — spec scenario R5 "Irregular gallery collapses gracefully" violated at runtime.**
   - `GalleryGrid.tsx` uses `span-12`, `md:span-5`, `md:span-4`, `md:span-3` (plus valid `md:row-span-2`). Tailwind v4 has no bare `span-*` utility — the canonical names are `col-span-*`. Proof from build output: `.grid-cols-12{...}` and `.md\:row-span-2{grid-row:span 2/span 2}` ARE generated from the same file, while zero `span-N`/`col-span-N` rules exist in any built CSS chunk; no custom `@utility` definitions anywhere in the repo.
   - Runtime consequence (from generated CSS semantics): all six cells auto-place one-per-column in a single row at ~1/12 width on EVERY viewport — no irregular 5·2rows/4/3/3/4/5 composition on desktop, no full-width stacking on mobile; labels visibly overflow their slivers.
   - Why gates stayed green: the covering test asserts the literal class strings (`toContain("md:span-5")`), which always match their own output — the Step-5f implementation-detail-coupling trap.
   - **Required before archive**: rename to `col-span-12` / `md:col-span-5|4|3` in `GalleryGrid.tsx` CELLS map + base cell string; tighten the test to assert the `col-span-` forms (which provably generate CSS); rerun all four gates. ~6-line code fix + test tweak. No spec text change needed.

### WARNING

1. **StorySteps accent renders upright, contradicting its own doc/test claims.** `StorySteps.tsx` L69 emits `class="... italic not-italic ..."`; both utilities are single-class specificity and `.not-italic{font-style:normal}` appears AFTER `.italic{font-style:italic}` in the built cascade (bytes 35804 > 35778), so `normal` wins — accent words ("único/visión/invitados") render upright Instrument Serif. Neither spec nor design mandates italics for StorySteps (scenario still passes), but apply-progress task 3.4 evidence claims "serif-italic accents", and the test's `toContain("italic")` is satisfied by the cancelling class itself. Fix: drop `not-italic` (one class removal) and make the assertion specific. Recommended alongside CRITICAL #1, not separately blocking.
2. **Manual visual checklist remains open** (apply-progress §Phase 4): crossfade timing eyeball, reduced-motion OS behavior, JS-disabled scrolling, admin/published-invitation pixel checks, live-server 404 spot-check. Tooling reality: no jsdom/browser automation. Per repo precedent (prior changes verified visuals via lint+tsc+build only) these ride as ACCEPTED WARNINGS and do NOT block archive — provided CRITICAL #1's fix is eyeballed once in dev if convenient.
3. **PR2 slice ~38% over review budget** — informational; see Deviation Verdict (b).

### SUGGESTION

1. Two `rgba()` glow literals in `.inv-photo` sit outside the `.landing` block (globals L272/L277). The hex-confinement contract passes literally (rgba ≠ hex) and the surface (minis) is the sanctioned accent area, but the design's "only hexes in the stylesheet live here" spirit is softened — worth one archive-note sentence.
2. Archive-note the `direction:rtl` alternating pattern and the md:=768px breakpoint snap together (Verdicts c/a).

---

## Changed File Coverage

Coverage analysis skipped — no coverage tool detected. Drift protection is provided structurally: fs-based contract guards pin globals.css/layout.tsx/landing sources; SSR-render tests pin component markup; acceptance guards pin language/purity/moodboard end-state.

---

## Archive-Readiness Checklist (for sdd-archive)

1. ☐ **Pre-archive fix first**: land CRITICAL #1 (GalleryGrid `col-span-*` rename + test hardening; optionally WARNING #1 `not-italic` removal); rerun `pnpm test && pnpm lint && pnpm tsc --noEmit && pnpm build`.
2. ☐ Create `openspec/specs/public-landing/spec.md` **wholesale** from `openspec/changes/novi-landing-editorial/specs/public-landing/spec.md` (new capability).
3. ☐ Sync `template-editorial-calida` MODIFIED prose delta (drop DM Sans enumeration; keep Playfair MUST + all 4 scenarios).
4. ☐ Sync `invitation-template` ADDED declaration delta (Declared Font-Variable Lifecycle requirement + 4 scenarios).
5. ☐ Doc-review #2: refresh README L143 capabilities parenthetical to the full set including `public-landing` (or generalize the enumeration).
6. ☐ Note doc-review #8 deferral (README L47/L94 + features/invitations/README staleness) as a future hygiene pass.
7. ☐ Moodboard snapshot travels with the archive move: the contract guard accepts either the change-folder path OR any `openspec/changes/archive/*novi-landing-editorial*/` directory containing it — moving the whole folder (snapshot included under `assets/`) keeps `pnpm test` green without editing the test. Verify after moving.
8. ☐ Record accepted deviations in archive/design notes: breakpoint snap md:=768 (a), budget profile (b), direction:rtl pattern (c), mini-palette hexes inside `.landing`, rgba() note.
9. ☐ Manual visual checklist stays attached to the archived change as accepted-open items (or gets run by a human beforehand — recommended at least for the post-fix gallery rendering).

---

## OVERALL VERDICT

### **PASS WITH WARNINGS** — flipped from **FAIL** on 2026-08-23 after independent remediation re-check (commits 20b4750 + beb98ef)

The original full-cycle verdict below was **FAIL**, issued 2026-08-23, blocked solely by CRITICAL #1 (GalleryGrid dead `span-*` utilities emitting zero CSS) with WARNING #1 (StorySteps `italic not-italic` cascade conflict) recommended alongside. Both remediations have been independently re-proven from source, from a fresh production build's emitted CSS, and from the prerendered runtime markup — see **Remediation re-check** at the end of this Full-cycle report. With those fixes confirmed: compliance moves 31/32 → **32/32** machine-verifiable scenarios, all four gates green on fresh execution, and the change is **ARCHIVE-READY** per the final checklist in the re-check section. Remaining warnings are the standing accepted set (manual visual checklist per tooling reality, budget profile, rgba() spirit-note) — none blocking.

---

**Historical record — original full-cycle verdict (superseded by the re-check above):**

### ~~**FAIL**~~ — one narrowly-scoped critical must be fixed before archive; everything else is PASS WITH WARNINGS quality.

31/32 spec scenarios compliant; all four gates green (129/129 · lint 0 · tsc 0, build ○ Static); scope discipline perfect (`src/templates/**`=0, admin=placeholder-only, zero client JS, js-ready absent); doc-review disposition correct (#1/#3/#4/#5/#6/#7 landed-and-verified, #2 owned by archive-sync, #8 deferred); deviation rulings (a) acceptable-recorded, (b) informational, (c) equivalent.

The single blocker is **CRITICAL #1**: the gallery's irregular-span composition silently emits zero CSS because `span-*` is not a Tailwind utility, breaking the R5 gallery scenario at every viewport while its string-based covering test stays green. The fix is ~6 lines of class renames (`col-span-*`) + a test tightening + a gate rerun. After that lands, the change is archive-ready per the checklist above; the remaining manual visual items ride as accepted warnings consistent with repo precedent.

---

## Remediation re-check (independent verification of commits 20b4750 + beb98ef)

**Date**: 2026-08-23 · **Verifier**: sdd-verify (scoped re-verification; read-only — no source or spec changes)
**Method**: every proof re-derived from source inspection and fresh execution; the fix report (apply-progress §Verify Remediation) was treated as claims to verify, not as evidence.

### Item-by-item evidence

| # | Re-check item | Verdict | Evidence |
|---|---------------|---------|----------|
| 1 | GalleryGrid source: zero bare `span-N`; canonical `col-span` classes; IRREGULAR pattern preserved | ✅ CONFIRMED | `GalleryGrid.tsx` CELLS spans: L12 `md:col-span-5 md:row-span-2` · L18 `md:col-span-4` · L24 `md:col-span-3` · L30 `md:col-span-3` · L36 `md:col-span-4` · L42 `md:col-span-5`; base cell L59 `col-span-12`. Composition = 5·2rows / 4 / 3 // 3 / 4 / 5 — non-uniform by construction. Repo-wide grep of `src/**/*.tsx` finds ZERO bare span-N class tokens (sole hit = prose comment in GalleryGrid.test.tsx L9). |
| 2 | Independent CSS proof from a FRESH `pnpm build` | ✅ CONFIRMED | Production chunk `.next/static/chunks/1tj1h-ugj6qu_.css`: present ×1 each — `.col-span-12{`, `.md\:col-span-3{`, `.md\:col-span-4{`, `.md\:col-span-5{`, `.md\:row-span-2{`, plus `.italic{`. Exhaustive span-family inventory of the chunk (`\.[A-Za-z\\:-]*span-[0-9]+`) returns ONLY those five canonical selectors; targeted bare-selector scan (plain + variant-prefixed) → 0 matches. No dead utilities attributable to any source remain. |
| 3 | Prerendered runtime markup (what actually ships) | ✅ CONFIRMED | `.next/server/app/index.html`: all six gallery cells carry `col-span-12` + the md: pattern above — the irregular composition is visible in shipped class strings; accent `<em>` tags carry `font-normal italic [font-family:var(--font-instrument-serif)]…` with NO `not-italic`. The single `.not-italic` rule left in prod CSS attributes to `src/invitations/shared/components/GuestGreeting.tsx` L38 (published-invitation surface — out of landing scope, legitimate). |
| 4 | StorySteps source + strengthened assertions | ✅ CONFIRMED | `StorySteps.tsx` L69: `<em className="font-normal italic [font-family:var(--font-instrument-serif)] text-[var(--ink)]">` — no `not-italic` anywhere in the file. `StorySteps.test.tsx` L41–45 extracts the `<em>` opening tag's class attribute and asserts at TOKEN level: `toContain("italic")` AND `not.toContain("not-italic")` — the substring trap (`toContain("italic")` satisfied by "not-italic") is eliminated; rationale documented in-test (L36–40). |
| 5 | Regression guards exist | ✅ CONFIRMED | `GalleryGrid.test.tsx` L48–52 asserts canonical `md:col-span-5/4/3`, `md:row-span-2`, `col-span-12`; L57–66 NEW negative guard tokenizes EVERY `class="…"` attribute and rejects any bare `span-\d+`/`span-full` token (checked on the last colon-segment, so even `md:span-3` variants cannot hide) while keeping `col-span-*`/`row-span-*` legal. Both strengthenings documented in-test and in apply-progress ("Lesson learned"). |
| 6 | Nothing else regressed | ✅ CONFIRMED | `git log --oneline -6`: HEAD `c2e608f` (SDD chore) atop `beb98ef` ← `20b4750` atop the pre-existing chain — exactly the two remediation commits plus pipeline metadata. `git diff beb98ef..HEAD --stat` = ONLY `openspec/changes/novi-landing-editorial/apply-progress.md` (+66 lines). Zero post-fix source deltas. |

### Gates rerun fresh during this re-check

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ **Test Files 21 passed (21) · Tests 129 passed (129)** · Duration 1.11s |
| `pnpm lint` | ✅ exit 0 (eslint, no output) |
| `pnpm tsc --noEmit` | ✅ exit 0 (no type errors) |
| `pnpm build` | ✅ Next.js 16.3.1 (Turbopack), compiled successfully in 451ms; TypeScript clean; `/` prerendered ○ (Static); 5/5 static pages generated |

### Spec impact

R5 scenario "Irregular gallery collapses gracefully": ❌ FAILING → ✅ **COMPLIANT** (canonical utilities asserted at token level AND real CSS proven emitted AND irregular composition visible in prerendered markup). Full-cycle compliance summary moves **31/32 → 32/32** at machine-verifiable level. WARNING #1 resolved: accents render serif-italic Instrument Serif; cascade conflict gone from both source and runtime markup.

### Final archive-readiness checklist (restated — item 1 now SATISFIED; items 2–9 unchanged in substance)

1. ☑ **Pre-archive fix**: CRITICAL #1 (20b4750) + WARNING #1 (beb98ef) landed and independently re-verified this session; all four gates green on fresh execution.
2. ☐ Create `openspec/specs/public-landing/spec.md` **wholesale** from `openspec/changes/novi-landing-editorial/specs/public-landing/spec.md` (new capability).
3. ☐ Sync `template-editorial-calida` MODIFIED prose delta (drop DM Sans enumeration; keep Playfair MUST + all 4 scenarios).
4. ☐ Sync `invitation-template` ADDED declaration delta (Declared Font-Variable Lifecycle requirement + 4 scenarios).
5. ☐ Doc-review #2: refresh README L143 capabilities parenthetical to the full set including `public-landing` (or generalize the enumeration).
6. ☐ Record doc-review #8 deferral (README L47/L94 + features/invitations README staleness) as a future hygiene pass.
7. ☐ Moodboard snapshot travels with the archive move: the contract guard accepts either the change-folder path OR any `openspec/changes/archive/*novi-landing-editorial*/assets/` directory — move the whole folder and verify `pnpm test` stays green afterwards.
8. ☐ Record accepted deviations in archive/design notes: (a) breakpoint snap md:=768px — note the gallery half of this deviation was previously moot under CRITICAL #1 and is NOW real shipped behavior worth one eyeball; (b) budget profile per slice; (c) `direction:rtl` alternating pattern; mini-palette hexes inside `.landing`; rgba() glow note.
9. ☐ Manual visual checklist rides as accepted-open items attached to the archived change (recommended before archive: one human pass over the NOW-FUNCTIONAL gallery breakpoints and the hero crossfade).

**Re-check verdict**: CRITICAL #1 RESOLVED · WARNING #1 RESOLVED · OVERALL **PASS WITH WARNINGS** (flipped from FAIL, 2026-08-23) · change is ARCHIVE-READY → proceed to sdd-archive.

