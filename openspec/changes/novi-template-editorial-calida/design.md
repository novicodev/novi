# Design: novi-template-editorial-calida

## Technical Approach

`editorial-calida-v1` aislado paralelo a `basic-event-v1`. Registry tipado + factory RSC `getRenderer(templateId)`. Patrón B pragmático (Engram #763): compartir comportamiento (`shared/{components,hooks,utils}` con variant/render-prop), no composición visual. Templates poseen `sections/` propias (Hero, Footer). 7 tokens scoped `.template-editorial-calida`, `next/font` Playfair+DM Sans, noise, scroll-lock. Zod `theme` nullable → cero regresión; dispatch por `events.template`.

3 PRs stacked-to-main, ask-always, <400 líneas/PR.

## Architecture Decisions

### Aislamiento

| Opción | Tradeoff | Decisión |
|---|---|---|
| Mutar `basic-event-v1` | Reutiliza código, rompe eventos live | Rechazada |
| **Nuevo `editorial-calida-v1` paralelo** | Duplica JSX inicial, cero regresión, rollback trivial | **Elegida** |
| Headless + discriminatedUnion | DRY máximo, prematura (1 template hoy) | Rechazada |

Rationale: Registry `as const` + CHECK 1 línea ya previsto.

### Qué compartir (B pragmática)

| Opción | Tradeoff | Decisión |
|---|---|---|
| Todo compartido (HeroBase 30 props) | Monstruo variant | Rechazada |
| Nada compartido | Duplica countdown/guest/map | Rechazada |
| **Comportamiento sí, composición no** | `shared` para lógica, `templates/*/sections` propio | **Elegida** |

Extracción mínima cuando duplique real. `useCountdown`/`sanitizeGuest`/`wa.me` sí; `Hero`/`Footer` no al inicio.

### Renderer factory

| Opción | Tradeoff | Decisión |
|---|---|---|
| `if(templateId)` en renderer | Condicionales crecen | Rechazada |
| **Factory `getRenderer` + `TemplateProvider`** | Registry resuelve `sections`+`renderOrder`, RSC puro | **Elegida** |

`[slug]/page.tsx` null-safe → `notFound()`.

### Theme sin regresión

| Opción | Tradeoff | Decisión |
|---|---|---|
| 7 campos required | Rompe validación basic | Rechazada |
| **7 `nullable().optional()` + defaults en `theme.ts`** | `publishableSchema` intacto | **Elegida** |

Tokens `#F7F5F0`/`#FFFFFF`/`#3B2E2B`/`#6E5A44`/`#4A5D36`/`#D4AF37`/burgundy+pink vía `var(--*)`.

### CSS + fonts

| Opción | Tradeoff | Decisión |
|---|---|---|
| `:root` global | Contamina basic | Rechazada |
| **`:root` + `.template-editorial-calida` scoped + `next/font` `variable/swap`** | Coexiste Geist, noise 0.035, `js-ready` lock | **Elegida** |

`globals.css` noise `body::before`, `reveal` IO, `prefers-reduced-motion`.

## Data Flow

```
[slug]/page.tsx (RSC) → supabase: events(template, published_config)
        │ getTemplate(id) → registry.ts
        ▼
getRenderer(templateId) → sections[*] RSC (Hero,Intro,Footer)
                        → islands Client (Countdown, GuestGreeting, RSVP)
                        → scoped CSS + font vars
```

**Secuencia (rules.design):**

```
Admin → createEvent(templateId) → CHECK IN (...) → draft_config=defaultConfig
Admin → Editor Zustand updateSection → preview InvitationRenderer(preview)
Admin → publishEvent → publishableSchema → UPDATE published_config=draft_config
User  → GET /[slug]?guest=Ana → blocklist → SELECT published_config only
      → Hero(RSC) + GuestGreeting(useSearchParams 80ch)
      → Countdown(throttled) + RSVP(wa.me rewrite)
```

Guest: RSC no lee query. `GuestGreeting` island `useSearchParams().get('guest')?.trim().slice(0,80)`. `RSVP` reescribe `wa.me/${phone}?text=` con nombre sanitizado; sin param = sin greeting.

Countdown: `useCountdown(target)` → `computeTimeLeft` → `useState(()=>compute)` + `setInterval 1000` (throttle minuto opcional) + split `aria-live off` grid / `polite` live region. SSR placeholder `—` evita mismatch.

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `src/templates/registry.ts` | Modify | +`"editorial-calida-v1"` |
| `src/templates/editorial-calida-v1/{config,theme,index}.ts` | Create | `defaultConfig`, 7 tokens, `renderOrder`+`sections` |
| `src/templates/editorial-calida-v1/sections/*` | Create | Hero 100dvh gate, Intro+Guest, Reserve hora+countdown seps, Location+Map, RSVP wa.me, PhotoShare QR pending, Footer overlay+Reveal |
| `src/invitations/renderer/InvitationRenderer.tsx` | Create | Factory `getRenderer` |
| `src/components/invitations/InvitationRenderer.tsx` | Modify | Delega a factory (compat) |
| `src/invitations/shared/components/*` | Create | Countdown, Gallery, RSVP, Map — variant cuando duplique real |
| `src/invitations/shared/hooks/useCountdown.ts` | Create | Hook throttled |
| `src/invitations/shared/utils/guest.ts` | Create | `sanitizeGuest`+`buildWhatsappUrl` |
| `src/lib/validation/invitation.ts` | Modify | theme 7 nullable + intro/photoShare nullable |
| `src/app/[slug]/page.tsx` | Modify | Dispatch `events.template` |
| `src/app/globals.css` | Modify | `.template-editorial-calida` tokens/noise/reveal/lock |
| `src/app/layout.tsx` | Modify | `Playfair_Display`+`DM_Sans` `next/font` |
| `supabase/migrations/*_editorial_calida.sql` | Create | `CHECK IN ('basic-event-v1','editorial-calida-v1')` |

Primitives bajo demanda, no pre-crear.

## Interfaces / Contracts

```ts
export const templateRegistry = {
  "basic-event-v1": BasicEventTemplate,
  "editorial-calida-v1": EditorialCalidaTemplate,
} as const;
export type TemplateId = keyof typeof templateRegistry;
export function getRenderer(id: string): FC<{config: InvitationConfig, preview?: boolean}> | null;
export function sanitizeGuest(raw: string|null): string|null; // trim 80ch
export function useCountdown(target: string|null): TimeLeft|null; // throttled
```

Zod: `themeSchema` 7 `nullable().optional()`, `intro`/`photoShare` nullable; `publishableSchema` sin cambio.

## Testing Strategy

| Layer | Qué | Cómo |
|-------|-----|------|
| Unit | theme nullable, `sanitizeGuest` 80ch, `computeTimeLeft` | vitest |
| Integration | factory dispatch ok/unknown→404, migration CHECK, `publishableSchema` intacto | vitest + testing-library |
| E2E | `?guest=` greeting+wa.me, countdown aria-live, scroll-lock noscript | playwright + `pnpm build && tsc --noEmit && lint` |

## Migration / Rollout

1. Migration `CHECK IN ('basic-event-v1','editorial-calida-v1')` idempotente; rollback `IN ('basic-event-v1')` si 0 rows editorial.
2. CSS scoped no afecta basic; `isValidTemplateId` guard en `createEvent`.
3. Stacked-to-main 3 PRs (ask-always): PR1 skeleton/theme/registry/migration, PR2 Hero/Intro/Reserve+Countdown, PR3 Location/RSVP/PhotoShare/Footer. Build verde por PR, <400 líneas.
4. Sin migración datos; `draft_config` existentes ignoran nuevos keys.

## Open Questions

- [ ] Alias `src/invitations/` ↔ `src/components/invitations/` — move incremental vs re-export?
- [ ] Throttle 1s vs 60s — ¿seps dorados necesitan segundos?
- [ ] QR `api.qrserver.com` CSP/img-src vs proxy `next/image`?
- [ ] `musicUrl` nullable placeholder para futuro?
