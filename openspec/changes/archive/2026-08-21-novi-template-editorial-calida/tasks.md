# Tasks: novi-template-editorial-calida

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~980 (280 + 340 + 360) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1 skeleton → PR2 Hero/Intro/Reserve+Countdown → PR3 Location/RSVP/PhotoShare/Footer+integration |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | Skeleton: registry, validation theme 7 tokens, globals.css scoped, layout fonts, migration CHECK | PR1 | base: main; ~280 lines |
| 2 | Hero/Intro/Reserve+Countdown shared (variant) | PR2 | base: PR1 branch; ~340 lines; depends PR1 |
| 3 | Location/RSVP/PhotoShare/Footer + integration | PR3 | base: PR2 branch; ~360 lines; depends PR2 |

## Phase 1: Foundation — Skeleton, Theme, Registry, Migration (PR1 ~280 lines)

- [x] 1.1 Create `src/templates/registry.ts` add `editorial-calida-v1` to `templateRegistry as const` + `TemplateId` (depends: none)
- [x] 1.2 Create `src/templates/editorial-calida-v1/{config,theme,index}.ts` `defaultConfig`, 7 tokens, `renderOrder` 7 ids (depends: 1.1)
- [x] 1.3 Modify `src/lib/validation/invitation.ts` theme 7 `nullable().optional()` + `intro`/`photoShare` nullable (depends: 1.1)
- [x] 1.4 Modify `src/app/globals.css` `:root` + `.template-editorial-calida` vars, noise 0.035, reveal, `js-ready` lock (depends: 1.2)
- [x] 1.5 Modify `src/app/layout.tsx` `Playfair_Display`+`DM_Sans` `next/font` `variable`/`swap` (depends: none)
- [x] 1.6 Create `supabase/migrations/*_editorial_calida.sql` `CHECK IN ('basic-event-v1','editorial-calida-v1')` (depends: 1.1)

## Phase 2: Core Sections + Shared Primitives (PR2 ~340 lines)

- [x] 2.1 Create `src/invitations/shared/utils/guest.ts` + `whatsapp.ts` `sanitizeGuest`/`buildWhatsAppUrl` 80ch (depends: 1.3)
- [x] 2.2 Create `src/invitations/shared/hooks/useCountdown.ts` `computeTimeLeft` + throttled 60s, SSR `—` (depends: none)
- [x] 2.3 Create `src/invitations/shared/components/Countdown.tsx` `"use client"` `role=timer` split aria-live (depends: 2.2)
- [x] 2.4 Create `src/templates/editorial-calida-v1/sections/Hero.tsx` 100dvh gate `data-open-invitation` `is-open` (depends: 1.2, 1.4)
- [x] 2.5 Create `Intro.tsx` + `shared/components/GuestGreeting.tsx` `useSearchParams` 80ch via 2.1 (depends: 2.1)
- [x] 2.6 Create `Reserve.tsx` hora `clamp(4rem,14vw,7rem)` + Countdown grid seps dorados via 2.3 (depends: 2.3)

## Phase 3: Remaining Sections + Integration (PR3 ~360 lines)

- [x] 3.1 Create `Location.tsx` + `shared/components/MapEmbed.tsx` `filtered` + `loading=lazy` (depends: 2.1)
- [x] 3.2 Create `RSVP.tsx` + `shared/components/WhatsAppRSVP.tsx` `wa.me` fallback (depends: 2.1)
- [x] 3.3 Create `PhotoShare.tsx` + `shared/components/ImageGallery.tsx` max12 QR pending `unoptimized` (depends: 1.2)
- [x] 3.4 Create `Footer.tsx` overlay `color-mix 78%` + `data-reveal` IO + `min-h 95svh` (depends: 1.4)
- [x] 3.5 Create `src/invitations/renderer/InvitationRenderer.tsx` `getRenderer(templateId)` RSC+islands null→`notFound()` (depends: 1.1, 2.4-3.4)
- [x] 3.6 Modify `src/app/[slug]/page.tsx` dispatch `events.template` → `getRenderer` null-safe (depends: 3.5)
- [x] 3.7 Modify `src/components/invitations/InvitationRenderer.tsx` re-export compat (depends: 3.5)

## Phase 4: Verification

- [x] 4.1 Unit `vitest` theme nullable + `sanitizeGuest` 80ch + `computeTimeLeft` expired (depends: 1.3, 2.1, 2.2)
- [x] 4.2 Integration factory dispatch ok/unknown→404 + CHECK + `publishableSchema` (depends: 3.5, 3.6)
- [x] 4.3 E2E `playwright` `?guest=` wa.me + countdown aria-live + scroll-lock noscript + `prefers-reduced-motion` — documented manual verification (depends: 2.5, 3.2)
- [x] 4.4 Verify `pnpm build && tsc --noEmit && lint` verde + no-leak basic (depends: all)
