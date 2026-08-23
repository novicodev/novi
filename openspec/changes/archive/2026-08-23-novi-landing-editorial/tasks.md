# Tasks: novi-landing-editorial

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | PR1 ~120–160 + PR2 ~250–350 + PR3 ~150–220 = **~520–730 total** (worst case 770) |
| Total vs 400 budget | Total ≈1.3–1.8× over; **each slice fits ≤400 individually** |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1 foundations → PR2 hero+gallery → PR3 story+CTA+cleanup |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main (PR1 base main; PR2 base PR1; PR3 base PR2) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

> **Decision pending user (ask-always):** confirm 3-PR split vs 2-PR merge (PR2+PR3 ≈400–570 — only viable at low end). Contingency per design §Migration: if PR2 exceeds budget mid-apply, split `minis.tsx` into its own slice.

### Doc-Review Fixes → Slices (all 8)

| # | Fix | Slice |
|---|-----|-------|
| 1 | README routing tree: add `page.tsx` landing line | PR3 (task 3.7) |
| 2 | README L143 capabilities parenthetical refresh | archive-sync post-merge (NOT these slices) |
| 3 | README Core Decisions: ADR-0003 bullet + backfill ADR-0002 pointer | PR1 (task 1.8) |
| 4 | `docs/adr/0002` Related: one cross-ref line to ADR-0003 | PR1 (task 1.8) |
| 5 | `template-editorial-calida` prose delta (−DM Sans) | DONE by sdd-spec; verify task 4.4 |
| 6 | Geist-literal dangling declaration deltas | DONE by sdd-spec; verify task 4.4 |
| 7 | Create `docs/adr/0003-scoped-token-injection-non-template-surfaces.md` | PR1 (task 1.7) |
| 8 | Hygiene batch (README L47/L94, features README) | Deferred — separate future pass |

## Phase 1: PR1 — Foundations (base main, ~120–160 lines)

Contracts RED-first (strict_tdd=true). Spec refs: R=public-landing requirement.

- [x] 1.1 RED: create `src/components/landing/source-contracts.test.ts` cases 1,2a,2b,3,4,6,7 (R8; case 5 lands in PR3). Expected failures today: case 1 (`globals.css` L10 self-cycle), 2b (`--font-instrument-serif` absent), 4 (zero `.landing` hexes). Guards already green: 2a, 3, 6, 7. Verify: `pnpm test` shows exactly those RED.
- [x] 1.2 GREEN fonts: modify `src/app/layout.tsx` — remove `Geist`, `DM_Sans`; add `Instrument_Sans{variable:"--font-sans",weight 400–700,swap}` + `Instrument_Serif{variable:"--font-instrument-serif",italic,swap}`; keep `Geist_Mono`→`--font-mono`; `lang="en"`→`"es"` (R3 ×3 scenarios).
- [x] 1.3 GREEN tokens: modify `src/app/globals.css` — DELETE L10 `--font-sans: var(--font-sans)`; add `@theme inline --font-display: var(--font-instrument-serif)`; add `.landing {…}` block holding the ONLY hexes in file (`--ivory/--ink/--muted-warm/--line`) + bg/color consumption rules (R2). Blocks L132–198 (`.template-editorial-calida*`, `[data-reveal]`, scroll-lock) byte-untouched.
- [x] 1.4 Rewrite `src/app/page.tsx`: static RSC, `export const metadata` es_ES title/description/openGraph, zero DB reads; `<div className="landing overflow-x-hidden">`; Wordmark header + static claim/kicker heading; empty placeholder sections for StorySteps/Gallery/Cta; `<Reveal />` (import `src/invitations/shared/components/Reveal`) mounted ONCE + `data-reveal` per section; NEVER `js-ready` (R1, R6).
- [x] 1.5 Create `src/components/landing/Wordmark.tsx`: "NOVI" uppercase, weight 700, tracking ≈0.42em, no icon (R5 Wordmark scenario).
- [x] 1.6 Gate: `pnpm test` all green · neighbors diff clean · `pnpm lint && pnpm tsc --noEmit && pnpm build`.
- [x] 1.7 Create `docs/adr/0003-scoped-token-injection-non-template-surfaces.md` per design outline (doc-review #7; font-var ownership restated incl. `--font-geist-sans`/`--font-sans-editorial` dead).
- [x] 1.8 Doc fixes #3+#4: README Core Decisions bullet → ADR-0003 (+backfill ADR-0002 pointer); ADR-0002 Related += cross-ref line.

## Phase 2: PR2 — Hero Collage + Gallery (base PR1 branch, ~250–350 lines)

- [x] 2.1 Append animation CSS to `.landing` section of globals.css: `@keyframes landing-swap` / `landing-swap-back` (PREFIXED names), `.hero-layer-a/b` opacity loop 7s ease-in-out infinite, `@media (prefers-reduced-motion: reduce)` → hide layer-b/freeze layer-a; mini-palette hexes declared as custom properties inside `.landing` so the hex-confinement guard keeps passing (R4).
- [x] 2.2 Create `src/components/landing/minis.tsx`: 4 hand-built universe compositions (editorial/XV/foto/minimal); NO imports from `src/templates/**`, no `InvitationConfig` coupling (R5 minis constraint).
- [x] 2.3 Create `src/components/landing/HeroCollage.tsx`: grid 1.15fr/0.85fr collapsing on narrow viewports (Tailwind md: = 768px, nearest standard step to the moodboard's 860px); claim VERBATIM "Tu evento merece algo especial desde el principio." with serif-italic accent on "algo especial"; kicker static; two absolute rotated mini layers + overflow-hidden/inset guards (R4 all 4 scenarios).
- [x] 2.4 Create `src/components/landing/GalleryGrid.tsx`: 12-col uneven spans (5·2rows/4/3/3/4/5), mobile-first span-12 collapse (Tailwind md: kicks the irregular layout); cell fills ONLY monochrome gradients from the four vars — no pink/orange/olive (R5 gallery scenario).
- [x] 2.5 Wire HeroCollage+GalleryGrid into page.tsx placeholders; grep `"use client"` under landing = 0 (R6).
- [x] 2.6 Gate: `pnpm test && pnpm lint && pnpm tsc --noEmit && pnpm build`.

## Phase 3: PR3 — Story Steps + CTA + Cleanup (base PR2 branch, ~150–220 lines)

- [x] 3.1 RED: append case 5 to source-contracts.test.ts — `!exists(public/moodboard.html)` ∧ snapshot present via change-folder path OR archived glob `openspec/changes/archive/*novi-landing-editorial*`; fails while moodboard exists (R7, R8#5).
- [x] 3.2 Copy `public/moodboard.html` → `openspec/changes/novi-landing-editorial/assets/moodboard-snapshot.html`; commit snapshot BEFORE deletion — same slice (design §Migration 3); then DELETE `public/moodboard.html` (R7).
- [x] 3.3 GREEN gate: `pnpm test`.
- [x] 3.4 Create `src/components/landing/StorySteps.tsx`: 01/02/03 alternating grid, outlined numerals `[-webkit-text-stroke]`, no cards/bordered boxes; Cuéntanos→Creamos→Compártela (R5 steps scenario).
- [x] 3.5 Create `src/components/landing/ClosingCta.tsx`: ink pill → `/admin/events` + closing line; label copy confirmed at apply (candidate "Crear mi invitación") (R5 CTA scenario).
- [x] 3.6 Complete page.tsx order: Wordmark→HeroCollage→StorySteps→GalleryGrid→ClosingCta (R5 order scenario).
- [x] 3.7 Modify `(admin)/admin/events/[id]/edit/EditorClientWrapper.tsx` L654 placeholder `"var(--font-geist-sans)"`→`"Georgia, serif"` (invitation-template ADDED scenario).
- [x] 3.8 Doc fix #1: README routing tree += page.tsx landing line.
- [x] 3.9 Gate: full suite + lint + tsc + build green; `git diff` proves `src/templates/**` untouched (invitation-template "Registry data stays untouched").

## Phase 4: Final Acceptance Pass

- [x] 4.1 Visual desktop+mobile: crossfade cycles ~7s pre-hydration; ≤860px hero collapse no h-overflow; ≤720px gallery full-width; `prefers-reduced-motion` = single static state (R4/R5). — machine subset executed (reduced-motion CSS guard, SSR layer markup, section order); browser-visual portion DEFERRED to manual checklist (apply-progress.md §Phase 4 — no jsdom/browser tooling)
- [x] 4.2 JS disabled: crossfade still runs; page scrolls fully (never scroll-locked); reveals follow accepted hidden-until-JS posture (R4/R6). — machine subset executed (zero client islands, js-ready ban, keyframes guards); scroll/crossfade-with-JS-off eyeball check DEFERRED to manual checklist
- [x] 4.3 Admin intact + "Inicio" lands on landing; editor Fuente placeholder = Georgia serif; published basic-event-v1 AND editorial-calida-v1 pixel-check vs declared changes only (R1/R3; template deltas' scenarios). — machine subset executed (`git diff main...HEAD -- '(admin)'` = only the placeholder fix; `href="/"` Inicio link verified; placeholder grep; templates diff = 0); published-invitation pixel-check DEFERRED to manual checklist
- [x] 4.4 `/moodboard.html` → 404; snapshot committed; GET `/` cacheable; verify doc-review #5/#6 deltas match shipped reality; note archive-sync owns #2 (#8 deferred) for sdd-archive (R7/R1). — executed: disk+build-output absence proven, snapshot committed, build shows `/` ○ Static, #5/#6 verified vs reality; live-server 404 spot-check listed in manual checklist

## Ordering / Dependency Notes

- PR1 MUST co-land font swap + L10 deletion + `.landing` block + suite cases 1–4/6/7, else contracts stay red (design §Migration 1–2). No component before token block exists.
- Animation/keyframe CSS rides PR2 (co-located with consumer; hexless ⇒ hex guard green at every commit point).
- Moodboard snapshot commit and deletion share PR3 only; contract case 5 is its own RED→GREEN inside that slice.
- ADR-0003 + README decisions bullet + ADR-0002 cross-ref ride PR1 together (doc-review timing rule).
- Revert order PR3→PR1; slices independently revertible; `src/templates/**` never touched anywhere.
