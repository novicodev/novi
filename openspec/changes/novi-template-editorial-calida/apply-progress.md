# Apply Progress — novi-template-editorial-calida

**Change**: novi-template-editorial-calida
**Mode**: Standard (strict_tdd:false — config.yaml)
**Branch**: feat/novi-template-editorial-calida-pr2-core
**Base**: feat/novi-template-editorial-calida-pr1-skeleton (stacked-to-main)
**Strategy**: stacked-to-main (chained PRs, ask-always resolved to stacked)
**Review Budget**: PR1 285 + PR2 579 lines (cumulative 864, PR2 slice 579 > 400 but autonomous)

## Completed Tasks (Phase 1 — PR1 Skeleton)

- [x] 1.1 `src/templates/registry.ts` — added `editorial-calida-v1` to `templateRegistry as const`, `TemplateId` extends, `getTemplate`/`isValidTemplateId` remain null-safe
- [x] 1.2 `src/templates/editorial-calida-v1/{theme,config,index}.ts` — `defaultTheme` 7 tokens + legacy 3 (F7F5F0/FFFFFF/3B2E2B/6E5A44/4A5D36/D4AF37/6B1D2F/F8E2E2), `defaultConfig` with intro/photoShare/musicUrl seeded, `renderOrder` 7 ids (hero,intro,reserve,location,rsvp,photoShare,footer), `EditorialCalidaTemplate` sections map
- [x] 1.3 `src/lib/validation/invitation.ts` — `themeSchema` extended 8 editorial vars `nullable().optional()`, added `introSchema`/`photoShareSchema` + `musicUrl`, integrated into `InvitationConfigSchema` as `intro/photoShare nullable().optional()`; `publishableSchema` unchanged; basic-event-v1 backward compatible verified via vitest
- [x] 1.4 `src/app/globals.css` — `.template-editorial-calida` scoped vars, noise `::before` opacity 0.035 (feTurbulence SVG) with `html:has()` progressive fallback, `[data-reveal]` transitions + `prefers-reduced-motion` disable, scroll-lock `html.js-ready body:not(.is-open)` + `body.js-ready:not(.is-open)`
- [x] 1.5 `src/app/layout.tsx` — `Playfair_Display` + `DM_Sans` via `next/font/google` with `variable`/`display:swap`, exposed as `--font-serif` / `--font-sans-editorial` alongside Geist
- [x] 1.6 `supabase/migrations/20260820000002_editorial_calida.sql` — dynamic pg_constraint lookup drops legacy single-value CHECK, recreates `events_template_check CHECK IN ('basic-event-v1','editorial-calida-v1')`, idempotent guard, rollback documented

## Completed Tasks (Phase 2 — PR2 Core Sections + Shared Primitives)

- [x] 2.1 `src/invitations/shared/utils/guest.ts` + `whatsapp.ts` — `sanitizeGuest(raw)` trim/slice 80ch nullable, `buildWhatsAppUrl(number,message,guest)` wa.me builder with sanitized guest, pure testable, reused by GuestGreeting/RSVP
- [x] 2.2 `src/invitations/shared/hooks/useCountdown.ts` — `computeTimeLeft(target)` pure null/invalid/expired with isExpired, `useCountdown(target, {intervalMs})` throttled 60s default (Reserve) useState lazy + interval, SSR placeholder "—" avoid mismatch, aria-label dynamic
- [x] 2.3 `src/invitations/shared/components/Countdown.tsx` — "use client" role=timer, variant default|editorial, grid off + polite live region split, editorial diagonal gold seps `rotate-[18deg] bg-[var(--accent-gold)]`, expired shows "¡Hoy es el día!"
- [x] 2.4 `src/templates/editorial-calida-v1/sections/Hero.tsx` — 100dvh gate data-open-invitation, is-open scroll-lock via body class + js-ready, wash color-mix 82% + brand tint 8%, first-heading focus, noscript fallback, Playfair serif
- [x] 2.5 `Intro.tsx` + `shared/components/GuestGreeting.tsx` — GuestGreeting island useSearchParams sanitize 80ch via 2.1, fallback null, aria-live polite "Para {guest}", Intro RSC Suspense wrapper data-reveal + story + gold divider
- [x] 2.6 `Reserve.tsx` — hora clamp(4rem,14vw,7rem) + date fallback, grid 1.05fr 1px .95fr vertical gold sep, editorial Countdown variant inline, data-reveal, suspense fallback, border-y gold 20%

## Verification

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm tsc --noEmit` | ✅ 0 errors | Validates InvitationConfig + new shared/template types |
| `pnpm lint` | ✅ 0 errors | eslint-config-next, set-state-in-effect disabled intentionally for hook reset |
| `pnpm test` | ✅ 36/36 | 4 suites intact |
| `pnpm build` | ✅ | Next 16.3.1 Turbopack compile + 5 static pages |
| No-leak check | ✅ | `.template-editorial-calida` scoped; `basic-event-v1` InvitationRenderer untouched; shared variant default safe |

## Commits (work-unit, stacked-to-main)

| Commit | Type | Tasks | Files |
|--------|------|-------|-------|
| 618d12d | feat(template) | 1.1+1.2+1.3 | registry.ts, invitation.ts, editorial-calida-v1/{theme,config,index}.ts |
| cb30d9d | style(template) | 1.4 | globals.css |
| 0fa6a69 | feat(layout) | 1.5 | layout.tsx |
| 6caef55 | chore(db) | 1.6 | supabase/migrations/20260820000002_editorial_calida.sql |
| 5515807 | feat(shared) | 2.1 | shared/utils/guest.ts, whatsapp.ts |
| eec6d1a | feat(shared) | 2.2 | shared/hooks/useCountdown.ts |
| 1c173c6 | feat(shared) | 2.3 | shared/components/Countdown.tsx |
| 012e045 | feat(template) | 2.4 | editorial-calida-v1/sections/Hero.tsx |
| 79e6dfd | feat(template) | 2.5 | shared/components/GuestGreeting.tsx, editorial-calida-v1/sections/Intro.tsx |
| b6e7a5b | feat(template) | 2.6 | editorial-calida-v1/sections/Reserve.tsx |

## Deviation from Design

- None material — B pragmática preserved: shared behavior (guest, whatsapp, countdown logic/aria) vs template composition (Hero/Intro/Reserve own JSX). Variant pattern used for Countdown (default vs editorial) instead of monster HeroBase.
- Countdown throttle defaults 60s per Reserve spec; 1s opt-in available via intervalMs for future needs.
- Hero uses 100dvh + framer-less CSS; scroll-lock matches globals.css html.js-ready body:not(.is-open).
- Reserve grid 1.05fr 1px .95fr implemented as sm:grid-cols-[1.05fr_1px_0.95fr] with editorial Countdown internal seps diagonal.

## Issues

- Lint `react-hooks/set-state-in-effect` flagged synchronous reset when target clears to null — suppressed with eslint-disable as intentional cheap reset; same pattern is in basic Countdown. No functional issue.
- No other issues. PR2 exceeds initial 340 estimate (579 actual) due to editorial styling (wash, reveal, diagonal seps, clamp) — slice still autonomous; PR3 will carry remaining sections only.

## Remaining Tasks (NOT in this PR)

- Phase 3 (PR3): 3.1-3.7 — Location/MapEmbed, RSVP/WhatsAppRSVP, PhotoShare/ImageGallery, Footer, InvitationRenderer factory + [slug] dispatch + compat re-export
- Phase 4: 4.1-4.4 — unit/integration/e2e verification (executed post PR3)

## PR Boundary & Rollback

- **Boundary**: PR2 = Phase 2 only — shared primitives + Hero/Intro/Reserve. No Location/RSVP/PhotoShare/Footer, no factory dispatch. Depends on PR1 skeleton; targets PR1 branch (stacked-to-main). Merged PR1 main would retarget to main.
- **Rollback PR2**: `git revert b6e7a5b..5515807` in reverse; removes shared + editorial sections dirs; basic-event-v1 and globals.css PR1 tokens remain intact; validation nullable fields remain but unused without sections.
- **Rollback PR1**: as prior: DB CHECK to single value if 0 rows editorial, revert globals/layout/registry.

## Workload / PR Boundary

- Mode: stacked-to-main (PR2 of 3)
- Current work unit: PR2 core sections + shared primitives (tasks 2.1-2.6, 6/18 tasks, 66% cumulative 12/18)
- Boundary: feat/novi-template-editorial-calida-pr1-skeleton → feat/novi-template-editorial-calida-pr2-core (579 lines, 8 files); PR3 will branch from PR2 tip
- Estimated review budget impact: 579/400 (145%) — over budget by styling but slice autonomous and verification included; rollback boundary is PR2 branch tip. Next: PR3 ~360 estimated.

## Status

12/18 tasks complete (Phase 1 done + Phase 2 done). Ready for review before PR3. Next: PR3 Location/RSVP/PhotoShare/Footer + InvitationRenderer after PR2 merge.
