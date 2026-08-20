# Tasks: novi-mvp-invitaciones — MVP Invitaciones

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 1100–1400 |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1 scaffold+DB → PR2 registry+Renderer+pública → PR3 editor → PR4 publish+storage |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: No — resolved to stacked-to-main (PR→main, A1)
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | Scaffold + DB | PR1 | Base `main`; Next+SSR+RLS+bucket; build verde |
| 2 | Registry+Renderer+pública | PR2 | Base PR1; RSC+islas+`/[slug]` 404 |
| 3 | Editor Zustand | PR3 | Base PR2; store+(admin)+RHF+preview |
| 4 | Publish+Storage | PR4 | Base PR3; atómico+gallery+e2e |

> Elegir **stacked-to-main** (PR→main) o **feature-branch-chain** (tracker `feat/novi-mvp-invitaciones`, PR1→tracker). `ask-always` bloquea apply hasta decidir.

## Phase 1: Foundation

- [x] 1.1 Scaffold Next15+Tailwind+shadcn+build verde (dep: —, est: M)
- [x] 1.2 `supabase/migrations/*events.sql` `events`+`UNIQUE(slug)`+`CHECK`+`jsonb`+RLS+bucket `invitation-assets` (dep: 1.1, est: S)
- [x] 1.3 `lib/supabase/{client,server,middleware}.ts`+`middleware.ts` @supabase/ssr (dep: 1.1, est: S)
- [x] 1.4 `lib/validation/invitation.ts` `InvitationConfigSchema`+`publishableSchema` (dep: 1.1, est: S)
- [x] 1.5 `lib/validation/event.ts`+`lib/slug.ts` regex 3–60+`isBlockedSlug` blocklist (dep:1.4, est: S)
- [x] 1.6 `lib/storage/{paths,upload}.ts`+`next.config.ts` `remotePatterns` (dep:1.2/1.5, est: S)

## Phase 2: Core

- [ ] 2.1 `templates/registry.ts` `as const {"basic-event-v1":…}`+`TemplateId` (dep:1.4, est: XS)
- [ ] 2.2 `templates/basic-event-v1/{config,theme}.ts` `defaultConfig`+`renderOrder` 7 (dep:2.1, est: S)
- [ ] 2.3 `components/invitations/InvitationRenderer.tsx` RSC puro `({config,preview?})` (dep:2.2, est: S)
- [ ] 2.4 RSC `sections/{Hero,EventInfo,Location,Footer}.tsx` Server+`next/image` (dep:2.3, est: M)
- [ ] 2.5 Islas `sections/{Countdown,Gallery,RSVP}.tsx` `"use client"` (dep:2.3, est: M)
- [ ] 2.6 `lib/actions/events.ts` `createEvent`/`updateDraftConfig` Zod+`SLUG_TAKEN` (dep:1.4/2.1, est: S)

## Phase 3: Integration

- [ ] 3.1 `app/(admin)/layout.tsx`+`admin/page.tsx`+`admin/events/page.tsx` (dep:2.6, est: S)
- [ ] 3.2 `stores/editorStore.ts` Zustand `updateSection`+`isDirty`+`beforeunload` (dep:2.3, est: S)
- [ ] 3.3 `app/(admin)/admin/events/[id]/edit/page.tsx` `draft→store`+RHF `watch→updateSection`+preview <100ms (dep:3.2/2.5, est: M)
- [ ] 3.4 Guardar solo `draft_config+updated_at` `isDirty=false` bloquea si Zod falla (dep:3.3, est: S)
- [ ] 3.5 `app/[slug]/page.tsx` RSC `isBlockedSlug→404`+`SELECT published_config`+`generateMetadata` (dep:2.3/1.5, est: S)
- [ ] 3.6 `publishEvent` atómico `SET published_config=draft_config,status='published'`+botón disabled (dep:3.4, est: S)
- [ ] 3.7 `uploadGalleryImage` `events/{id}/gallery/{uuid}` límite 12/5MB (dep:1.6/3.3, est: S)

## Phase 4: Testing

- [ ] 4.1 Unit `vitest` Zod+`slug` blocklist+`paths` (dep:1.4–1.6, est: S)
- [ ] 4.2 Integration `testing-library+msw` Actions+publish atómico+Renderer puro (dep:2.6/3.6, est: M)
- [ ] 4.3 E2E `playwright` 14 pasos crear→publish→`/[slug]`→draft sin leak→404+`pnpm build` (dep:3.5–3.7, est: M)

## Phase 5: Docs

- [ ] 5.1 `README.md`+`features/invitations/README.md`+`.env.example` sin secrets (dep:4.3, est: XS)
- [ ] 5.2 Rollback `drop table+delete bucket+git revert` verificado (dep:4.3, est: XS)
