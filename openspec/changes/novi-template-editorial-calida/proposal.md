# Proposal: novi-template-editorial-calida

## Intent

Template aislado `editorial-calida-v1` (vibe XV crema/oliva/dorado, serif) sin tocar `basic-event-v1`. Valida registry tipado + factory.

## Scope

### In Scope
- `editorial-calida-v1/{config,theme,index}.ts` — 7 tokens, 7–8 secciones.
- Secciones XV: Hero 100dvh gate, Intro+Guest, Reserve hora+countdown seps dorados, Location filtrado, RSVP `wa.me`, PhotoShare QR pending, Footer overlay + Reveal IO.
- `globals.css` `:root`+`.template-editorial-calida` (tokens `#F7F5F0`/`#4A5D36`/gold/burgundy/pink, noise, scroll-lock).
- `next/font` Playfair+DM Sans (`variable`/`swap`) en `layout.tsx`.
- `validation/invitation.ts` — theme 7 `nullable().optional()` + intro/photoShare nullable; publishable intacto.
- Factory `getRenderer(templateId)` RSC+islands (Countdown throttled, Guest, RSVP).
- `registry.ts` + migration CHECK `IN (...)`.
- `[slug]/page.tsx` dispatch por `events.template`; `?guest=` 80ch islands.

### Out of Scope
- MusicPlayer autoplay, venue estructurado, drive real, mutar basic, discriminatedUnion prematura.

## Capabilities

### New Capabilities
- `template-editorial-calida`: `editorial-calida-v1` tokens/fonts/secciones/reveal.

### Modified Capabilities
- `invitation-template`: theme nullable + factory.
- `event-management`: CHECK migration.
- `public-invitation`: dispatch template + guest + countdown aria-live.

## Approach

Opción 1 exploration — paralelo aislado. Zod opcionales (0 regresión), registry+CHECK 1 línea, CSS scoped, Astro→islands. Sin deps nuevas. 3 PRs stacked-to-main: PR1 skeleton/theme/registry/migration, PR2 Hero/Intro/Reserve+Countdown, PR3 Location/RSVP/PhotoShare/Footer.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/templates/editorial-calida-v1/*` | New | config/theme/secciones |
| `src/components/.../editorial-calida/*` | New | 7–8 RSC/islands |
| `src/templates/registry.ts` | Modified | add `editorial-calida-v1` |
| `src/lib/validation/invitation.ts` | Modified | theme 7 nullable |
| `InvitationRenderer.tsx` | Modified | factory |
| `src/app/[slug]/page.tsx` | Modified | dispatch + guest |
| `src/app/globals.css` | Modified | tokens/noise/reveal |
| `src/app/layout.tsx` | Modified | next/font vars |
| `supabase/migrations/*` | New | CHECK `IN (...)` |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Theme rompe basic | Med | `nullable().optional()` + defaults |
| CHECK drift | Low | migration + guard |
| Countdown mismatch | Med | client island + placeholder |
| Guest SSR/CSR | Med | islands `useSearchParams` 80ch |
| Scroll-lock a11y | Low | `js-ready` + noscript |
| >400 líneas | High | 3 PRs stacked |

## Rollback Plan

Revert registry+factory. DB down `CHECK IN ('basic-event-v1')` (bloquear si hay rows editorial). Revert globals/layout. Draft opcionales ignorados. `isValidTemplateId`→`notFound()`.

## Documentation Impact

### Architecture Docs
- [x] Update: `invitation-template/spec.md` vía archive.

### ADR
- [ ] Not required.

### Feature Documentation
- [ ] No changes required.

### Other Documentation
- [ ] None.

## Dependencies

- XV explorada. `next/font` (next). Migration Supabase. `useSearchParams`.

## Success Criteria

- [ ] basic sin regresión.
- [ ] editorial 7 tokens/2 fonts/7–8 secciones + reveal/noise/lock.
- [ ] `build`/`tsc`/`lint` verdes.
- [ ] CHECK ambos; `notFound()` null-safe.
- [ ] countdown sin mismatch + aria-live; guest 80ch.
- [ ] deps en `config.yaml`; PRs <400.
