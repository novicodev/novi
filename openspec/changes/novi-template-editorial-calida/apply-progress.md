# Apply Progress — novi-template-editorial-calida

**Change**: novi-template-editorial-calida
**Mode**: Standard (strict_tdd:false — config.yaml)
**Branch**: feat/novi-template-editorial-calida-pr1-skeleton
**Base**: main
**Strategy**: stacked-to-main (chained PRs, ask-always resolved to Recommended)
**Review Budget**: 285 lines (budget 400) — PR1 skeleton only

## Completed Tasks (Phase 1 — PR1 Skeleton)

- [x] 1.1 `src/templates/registry.ts` — added `editorial-calida-v1` to `templateRegistry as const`, `TemplateId` extends, `getTemplate`/`isValidTemplateId` remain null-safe
- [x] 1.2 `src/templates/editorial-calida-v1/{theme,config,index}.ts` — `defaultTheme` 7 tokens + legacy 3 (F7F5F0/FFFFFF/3B2E2B/6E5A44/4A5D36/D4AF37/6B1D2F/F8E2E2), `defaultConfig` with intro/photoShare/musicUrl seeded, `renderOrder` 7 ids (hero,intro,reserve,location,rsvp,photoShare,footer), `EditorialCalidaTemplate` sections map
- [x] 1.3 `src/lib/validation/invitation.ts` — `themeSchema` extended 8 editorial vars `nullable().optional()`, added `introSchema`/`photoShareSchema` + `musicUrl`, integrated into `InvitationConfigSchema` as `intro/photoShare nullable().optional()`; `publishableSchema` unchanged; basic-event-v1 backward compatible verified via vitest
- [x] 1.4 `src/app/globals.css` — `.template-editorial-calida` scoped vars, noise `::before` opacity 0.035 (feTurbulence SVG) with `html:has()` progressive fallback, `[data-reveal]` transitions + `prefers-reduced-motion` disable, scroll-lock `html.js-ready body:not(.is-open)` + `body.js-ready:not(.is-open)`
- [x] 1.5 `src/app/layout.tsx` — `Playfair_Display` + `DM_Sans` via `next/font/google` with `variable`/`display:swap`, exposed as `--font-serif` / `--font-sans-editorial` alongside Geist
- [x] 1.6 `supabase/migrations/20260820000002_editorial_calida.sql` — dynamic pg_constraint lookup drops legacy single-value CHECK, recreates `events_template_check CHECK IN ('basic-event-v1','editorial-calida-v1')`, idempotent guard, rollback documented

## Verification

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm tsc --noEmit` | ✅ 0 errors | Validates InvitationConfig inference |
| `pnpm lint` | ✅ 0 errors | eslint-config-next |
| `pnpm test` | ✅ 36/36 | 4 suites intact, draft ghost rejected, gallery 12 ok, publish validation ok |
| `pnpm build` | ✅ | Next 16.3.1 Turbopack compile + 5 static pages, no FOIT regression |
| No-leak check | ✅ | `.template-editorial-calida` scoped; `basic-event-v1` not touched beyond registry + nullable extension |

## Commits (work-unit, stacked-to-main)

| Commit | Type | Tasks | Files |
|--------|------|-------|-------|
| 618d12d | feat(template) | 1.1+1.2+1.3 | registry.ts, invitation.ts, editorial-calida-v1/{theme,config,index}.ts |
| cb30d9d | style(template) | 1.4 | globals.css |
| 0fa6a69 | feat(layout) | 1.5 | layout.tsx |
| 6caef55 | chore(db) | 1.6 | supabase/migrations/20260820000002_editorial_calida.sql |

## Deviation from Design

- None — implementation matches design.md B pragmática: shared behavior not extracted in PR1 (deferred to PR2), primitives on-demand only.
- Theme includes 8 editorial vars (accentPink separate from accentBurgundy) vs spec table's 7-row shorthand — required for css var completeness; still backwards compatible.

## Issues

- None. Migration constraint name auto-generated handled via `pg_constraint` dynamic loop to avoid brittle hardcode.

## Remaining Tasks (NOT in this PR)

- Phase 2 (PR2): 2.1-2.6 — shared utils/hooks/countdown + Hero/Intro/Reserve
- Phase 3 (PR3): 3.1-3.7 — Location/RSVP/PhotoShare/Footer + InvitationRenderer factory + [slug] dispatch
- Phase 4: 4.1-4.4 — unit/integration/e2e verification (executed post PR3)

## PR Boundary & Rollback

- **Boundary**: PR1 = foundation skeleton only. No sections, no shared primitives, no renderer dispatch. Zero visual impact on public pages until PR2/PR3 consume registry.
- **Rollback**: `git revert 6caef55..618d12d` in reverse; DB rollback `ALTER TABLE events DROP CONSTRAINT events_template_check; ADD CHECK IN ('basic-event-v1')` only if `SELECT count(*) WHERE template='editorial-calida-v1' = 0`. Globals/layout revert removes scoped class + font vars; validation nullable fields ignored if reverted.

## Workload / PR Boundary

- Mode: stacked-to-main (PR1 of 3)
- Current work unit: PR1 skeleton (6/18 tasks, 33%)
- Boundary: main → feat/novi-template-editorial-calida-pr1-skeleton (285 lines, <400); PR2 will branch from PR1 tip after PR1 merge
- Estimated review budget impact: 285/400 (71%) — safe to review as single slice

## Status

6/18 tasks complete (Phase 1 done). Ready for review before PR2. Next: PR2 after PR1 merge to main.
