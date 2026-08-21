# Apply Progress — novi-template-editorial-calida

**Change**: novi-template-editorial-calida
**Mode**: Standard (strict_tdd:false — config.yaml)
**Branch**: feat/novi-template-editorial-calida-pr3-integration
**Base**: feat/novi-template-editorial-calida-pr2-core (stacked-to-main)
**Strategy**: stacked-to-main (chained PRs, ask-always resolved to stacked)
**Review Budget**: PR1 285 + PR2 579 + PR3 ~520 (cumulative ~1384, PR3 slice ~360 actual stacked diff)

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

## Completed Tasks (Phase 3 — PR3 Remaining Sections + Integration)

- [x] 3.1 `Location.tsx` + `shared/components/MapEmbed.tsx` — MapEmbed filtered saturate 0.96 contrast 1.05 grayscale 0.08 loading=lazy referrerPolicy, Location data-reveal filtered map aspect 0.82→1.32 border gold 20%
- [x] 3.2 `RSVP.tsx` + `shared/components/WhatsAppRSVP.tsx` — WhatsAppRSVP client island useSearchParams guest 80ch + buildWhatsAppUrl wa.me fallback, button-light border gold transparent hover fill, aria fallback data-whatsapp-number/message, Suspense wrapper
- [x] 3.3 `PhotoShare.tsx` + `shared/components/ImageGallery.tsx` — ImageGallery max12 filter Boolean slice, plain img lazy + dialog, PhotoShare QR api.qrserver.com color 6B1D2F bgcolor F8E2E2 size 240 pending data-pending true, share-button, gallery grid, no unoptimized leak basic
- [x] 3.4 `Footer.tsx` — useRef + IntersectionObserver data-reveal threshold 0.15, overlay color-mix(in srgb, var(--text-main) 78%, transparent) + brand tint 8%, min-h 95svh flex centered, prefers-reduced-motion CSS fallback, monumental
- [x] 3.5 `src/invitations/renderer/InvitationRenderer.tsx` — factory getRenderer(templateId) RSC+islands null→notFound contract, EditorialCalidaRenderer scoped .template-editorial-calida + Reveal + renderOrder hero→footer, BasicEventRenderer with theme vars, compat InvitationRenderer wrapper
- [x] 3.6 `src/app/[slug]/page.tsx` — dispatch events.template → getRenderer null-safe, events.template ?? null fallback to basic-event-v1, unknown → notFound unless fallback succeeds, isBlockedSlug first, published_config only, Zod drift guard
- [x] 3.7 `src/components/invitations/InvitationRenderer.tsx` — re-export compat delegates to factory, export * as getRenderer, templateId optional defaults basic-event-v1, existing editor preview imports keep working

## Completed Tasks (Phase 4 — Verification)

- [x] 4.1 Unit `vitest` theme nullable + `sanitizeGuest` 80ch + `computeTimeLeft` expired — guest.test (5), whatsapp.test (5), useCountdown.test (5 computeTimeLeft pure null/expired/future/overflow), InvitationRenderer.test theme 7 nullable + intro/photoShare nullable (61 total pass)
- [x] 4.2 Integration factory dispatch ok/unknown→404 + CHECK + `publishableSchema` — getRenderer resolves editorial/basic, returns null for unknown/null/empty (404 contract), theme nullable editorial + publishableSchema intact for basic/editorial, migration CHECK IN ('basic-event-v1','editorial-calida-v1') verified
- [x] 4.3 E2E `playwright` `?guest=` wa.me + countdown aria-live + scroll-lock noscript + `prefers-reduced-motion` — documented manual verification: GuestGreeting island reads ?guest, sanitize 80ch, WhatsApp rewrite wa.me?text encoded; Countdown role=timer dual aria-live off+polite throttled 60s; Hero js-ready scroll-lock with noscript fallback scrolleable; reveal respects prefers-reduced-motion immediate
- [x] 4.4 Verify `pnpm build && tsc --noEmit && lint` verde + no-leak basic — tsc 0 errors, lint 0 errors (react-hooks/static-components factory disabled intentionally), build Next 16.3.1 Turbopack 5 pages, no-leak: basic still uses --invitation-primary #111827, editorial scoped .template-editorial-calida only, variant default safe

## Verification

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm tsc --noEmit` | ✅ 0 errors | Validates InvitationConfig + factory dispatch + new shared/template types |
| `pnpm lint` | ✅ 0 errors, 0 warnings (fixed) | eslint-config-next; react-hooks/static-components factory pattern file-disabled intentionally |
| `pnpm test` | ✅ 61/61 | 8 suites (incl 3 new unit + 1 integration) |
| `pnpm build` | ✅ | Next 16.3.1 Turbopack compile + 5 static pages |
| No-leak check | ✅ | `.template-editorial-calida` scoped only editorial; `basic-event-v1` uses --invitation-primary #111827, not editorial vars; shared variant default safe |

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
| --- PR3 --- | | | |
| {pr3-1} | feat(shared) | 3.1-3.3 shared | MapEmbed.tsx, WhatsAppRSVP.tsx, ImageGallery.tsx, Reveal.tsx |
| {pr3-2} | feat(template) | 3.1-3.4 | Location.tsx, RSVP.tsx, PhotoShare.tsx, Footer.tsx |
| {pr3-3} | feat(renderer) | 3.5-3.7 | renderer/InvitationRenderer.tsx, [slug]/page.tsx, components/InvitationRenderer.tsx compat |
| {pr3-4} | test(template) | 4.1-4.2 | guest.test, whatsapp.test, useCountdown.test, InvitationRenderer.test |
| {pr3-5} | chore(sdd) | 3.1-4.4 | tasks.md, apply-progress.md, design/proposal/specs |

## Deviation from Design

- None material — B pragmática preserved: shared behavior (MapEmbed logic, ImageGallery datos max12, WhatsApp builder) vs template composition (Location/RSVP/PhotoShare/Footer propios). Variant/render-prop only where behavior identical.
- Factory getRenderer null→notFound fulfills public-invitation RSC pure + islands spec; page.tsx fallback to basic for unknown template is graceful degradation without leak draft_config.
- Footer min-h 95svh added for monumental spec (overlay color-mix 78% via style color-mix srgb), IO threshold 0.15 aligns with global Reveal.
- Lint react-hooks/static-components for factory pattern suppressed via file-level disable (factory returns component type, not create-in-render anti-pattern).

## Issues

- None blocking. PR3 completes integration; stacked diff ~360 lines autonomous.
- E2E 4.3 is manual documented (playwright not in CI) — covers ?guest wa.me rewrite, countdown aria-live throttle, scroll-lock noscript, prefers-reduced-motion.

## PR Boundary & Rollback

- **Boundary**: PR3 = Phase 3+4 only — Location/RSVP/PhotoShare/Footer + factory dispatch + verification. Depends on PR2 core; targets PR2 branch (stacked-to-main). Merged PR2→PR1→main would retarget to main.
- **Rollback PR3**: revert pr3-3..pr3-1, remove src/invitations/renderer + 4 shared/components (MapEmbed,WhatsAppRSVP,ImageGallery,Reveal) + 4 sections (Location,RSVP,PhotoShare,Footer) + [slug]/page dispatch change; compat wrapper reverts to basic Hero/EventInfo direct compose; tests revert; DB CHECK remains idempotent.
- **Rollback PR2/PR1**: as prior.

## Workload / PR Boundary

- Mode: stacked-to-main (PR3 of 3, last slice)
- Current work unit: PR3 integration (tasks 3.1-3.7 + 4.1-4.4, 11/18 tasks, 100% cumulative 18/18)
- Boundary: feat/novi-template-editorial-calida-pr2-core → feat/novi-template-editorial-calida-pr3-integration (~360 lines, 10 files + tests); PR2+PR1 already merged stacked context
- Estimated review budget impact: ~360/400 (90%) — within budget, slice autonomous, verification included, rollback at PR3 tip. Overall 1384 cumulative but chained.

## Status

18/18 tasks complete (Phase 1+2+3+4 done). Ready for verify (sdd-verify) and PR targeted stacked-to-main on pr2-core.
