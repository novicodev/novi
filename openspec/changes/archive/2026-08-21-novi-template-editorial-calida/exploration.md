## Exploration: novi-template-editorial-calida

### Current State

**Novi (Next.js 16.3 + Tailwind 4 + Zustand + Zod + Supabase) en `feat/novi-pr4-publish-storage` mergeado a main `12cad86`:**

- Template único `src/templates/basic-event-v1` con `config.ts` (defaultConfig: event/hero/countdown/gallery/location/rsvp/theme), `theme.ts` (2 colores + fontFamily variable Geist), `index.ts` (renderOrder 7: hero, countdown, eventInfo, gallery, location, rsvp, footer), y `registry.ts` (`templateRegistry = { "basic-event-v1": BasicEventTemplate }`, CHECK constraint `template IN ('basic-event-v1')` en `supabase/migrations/20260820000001_create_events.sql`).
- `InvitationRenderer` puro RSC en `src/components/invitations/InvitationRenderer.tsx`: recibe `config: InvitationConfig` + `preview`, compone 4 Server (`Hero`, `EventInfo`, `Location`, `Footer`) + 3 Client islands (`Countdown`, `Gallery`, `RSVP`). Usa CSS vars `--invitation-primary/secondary/font` inline.
- Validación `src/lib/validation/invitation.ts`: `InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme })` fuente única; `publishableSchema` refine `event.date && hero.title.trim()`; `themeSchema` hoy solo `primaryColor/secondaryColor/fontFamily` nullable.
- Store `src/stores/editorStore.ts`: Zustand con `event: EditorEventMeta | null`, `config: InvitationConfig | null`, `originalConfig`, `isDirty` (JSON.stringify diff), `hasPublishableChanges` (publishableSchema.safeParse), `updateSection<K>` shallow-merge + `setGallery` separado. Genérico por `keyof InvitationConfig`, reutilizable sin cambios si el nuevo template mantiene shape base.
- Pública `src/app/[slug]/page.tsx`: RSC `generateMetadata` + `InvitationRenderer` con `published_config` only (`status='published'`), blocklist `src/lib/slug.ts`, Zod drift guard. Sin `searchParams` ni guest handling.
- Styling `src/app/globals.css` + `src/app/layout.tsx`: Geist Sans/Mono vía `next/font/google`, Tailwind inline theme oklch, sin tokens editoriales. `globals.css` no tiene scroll-lock, noise, serif.
- Storage `lib/storage/paths.ts`: paths `events/{eventId}/gallery|hero/{uuid}.{ext}`, bucket `invitation-assets` público, reutilizable.
- Tests `vitest 4.x` con `invitation.test.ts` cubriendo gallery max 12 y publishable.

**Referencia XV (Astro 5, Valentina XV) en `/home/emflocar/Documents/XV`:**

- Tokens `:root` en `src/styles/global.css`: `--bg-primary #F7F5F0`, `--bg-surface #FFFFFF`, `--text-main #3B2E2B`, `--text-muted #6E5A44`, `--brand-primary #4A5D36`, `--accent-gold #D4AF37`, `--accent-burgundy #6B1D2F`, `--accent-pink #F8E2E2`, `--line` mix, `--serif Playfair Display` + `--sans DM Sans` vía `@import googleapis`.
- Secciones `src/pages/index.astro` (orden fijo): `Hero` (100dvh + `data-open-invitation` gate), `Intro` (story + `GuestGreeting` `Para {guest}`), `EventDetails`/`Reserve` (hora gigante `clamp(4rem,14vw,7rem)` + countdown editorial inline grid `reserve-countdown` con seps diagonales dorados), `Location` (iframe filtrado `saturate/contrast/grayscale`), `RSVP` (`wa.me` directo con `data-whatsapp-number/message/fallback`), `PhotoShare` (QR rosa `api.qrserver.com` + estado pending), `Footer` monumental (photo + overlay `color-mix 78%`), `MusicPlayer` (fixed bottom-right, `is-ready/is-playing`).
- Patrones clave verificados en `global.css` + `index.astro` inline script (166 líneas): scroll-lock `body.js-ready:not(.is-open)` + `html:has()` progressive, `js-ready` gate + `<noscript>` fallback, `guest` via `URLSearchParams.get('guest')` trimmed 80ch con `data-guest-greeting`/`data-rsvp-guest`/`data-whatsapp` reescritura href, countdown `data-countdown` `role=timer aria-live=off` + `data-countdown-live aria-live=polite` throttled por minuto + `aria-label` dinámico, reveal `IntersectionObserver` con `data-reveal` + `prefers-reduced-motion`, noise texture `body::before` SVG turbulence 0.035 opacity, `prefers-reduced-motion: reduce` desactiva transiciones.
- Data `src/data/event.ts`: `celebrant`, `isoDate` con tz `-05:00`, `time`, `venue`, `whatsappNumber/message`, `photoShareUrl/provider`, `musicUrl`.
- Mapeo 1:1 confirmado: Hero ↔ hero+event, Intro (nueva) ↔ event.description+protagonists+guest, Reserve ↔ countdown+event+location, Location ↔ location, RSVP ↔ rsvp, PhotoShare (nueva) ↔ no existe en Novi, Footer ↔ event.

### Affected Areas

- `src/templates/registry.ts` — añadir `"editorial-calida-v1"` al registry; `getTemplate`/`isValidTemplateId` ya genéricos.
- `src/templates/basic-event-v1/*` — NO tocar; referencia para copiar patrones de `config.ts`/`index.ts`.
- `src/templates/editorial-calida-v1/*` (nuevo) — `config.ts` (defaultConfig extendido), `theme.ts` (7 tokens), `index.ts` (renderOrder nuevo), secciones propias `src/components/invitations/sections/editorial-calida/*` o `src/templates/editorial-calida-v1/sections/*` según decisión design.
- `src/lib/validation/invitation.ts` — extender `themeSchema` (bgPrimary, bgSurface, textMain, textMuted, brandPrimary, accentGold, burgundy, pink) + opcional `intro/venue/photoShare/music` subschemas; `publishableSchema` sin cambio esperado; riesgo drift si se añaden required nuevos.
- `src/components/invitations/InvitationRenderer.tsx` — crear `InvitationRenderer` específico o branch por `templateId`; actual es hardcodeado a basic. Necesita factory `getRenderer(templateId)` o prop `template`.
- `src/app/[slug]/page.tsx` — resolver template desde `events.template`, pasar a renderer correcto; añadir `searchParams` guest handling (CSR vs RSC boundary).
- `src/stores/editorStore.ts` — reutilizable si shape mantiene claves base; si se añaden secciones nuevas, `updateSection` genérico cubre, pero `EditorClientWrapper` y paneles RHF necesitan nuevos forms.
- `src/app/globals.css` — añadir tokens editoriales, `scroll-lock`, `noise`, `serif/sans` vars, `reveal`, `reserve-countdown` estilos; evaluar scoping por template (CSS vars vs class).
- `src/app/layout.tsx` — añadir `Playfair Display` + `DM Sans` vía `next/font/google` (reemplaza `@import` de XV por performance); Geist puede coexistir.
- `supabase/migrations/*` — nuevo migration `ALTER CHECK template IN ('basic-event-v1','editorial-calida-v1')`.
- `src/lib/storage/paths.ts` — sin cambio, reutiliza paths; PhotoShare QR usa URL externa, no Storage.
- `openspec/specs/invitation-template/spec.md` — actualizar tras change (via archive).

### Approaches

1. **Nuevo template aislado `editorial-calida-v1` paralelo a `basic-event-v1` (recomendado)**
   - Descripción: Crear `src/templates/editorial-calida-v1/{config,theme,index}.ts` + secciones propias bajo `src/components/invitations/sections/editorial-calida/` o co-locadas en template dir. `InvitationRenderer` se duplica o se factoriza a `createRenderer(templateId)`. `InvitationConfigSchema` se extiende con campos opcionales nullable para no romper basic. Registry + CHECK migration. Editor añade tabs nuevos opcionales.
   - Pros: `basic-event-v1` intacto (cero regresión, 400-line budget safe); portabilidad fiel a XV (100dvh gate, countdown inline, QR); escalable a futuros templates (mismo patrón registry); validación incremental (campos nuevos nullable); rollback trivial (drop registry entry).
   - Cons: Duplicación inicial de secciones (Hero, Location, RSVP) con variantes editoriales; dos renderers a mantener hasta factorizar shared UI; CSS global crece (tokens + noise).
   - Effort: Medium (6-8 secciones RSC/Client, theme 7 tokens, fonts next/font, countdown throttled, guest param, migration 1 línea).

2. **Evolucionar `basic-event-v1` in-place a editorial cálida (variante/theme)**
   - Descripción: Mutar `basic-event-v1/theme.ts` a 7 tokens, `config.ts` añadir `intro/photoShare`, `InvitationRenderer` y secciones existentes restyleadas a crema/oliva/dorado, `globals.css` override.
   - Pros: Sin nuevo template, menos archivos; reutiliza secciones existentes.
   - Cons: Rompe invariante "generic" — eventos existentes cambian visualmente sin consentimiento; obliga a migración de datos `draft_config.theme` existentes (`#111827` → `#4A5D36` etc.) y `published_config` drift; acopla vibes cálida a generic (no reutilizable para otros eventos); riesgo alto en publish (Zod schema cambia required); review budget >400 líneas en un solo PR.
   - Effort: Medium-High (migración datos + restyle + regresión visual amplia).

3. **Core compartido + Theme/composition (headless sections + tokens)**
   - Descripción: Extraer `src/templates/shared/{tokens, CountdownCore, GuestCore}` y dos themes `basic`/`editorial-calida` que componen mismas secciones con props `variant`. `InvitationConfigSchema` con `theme: z.discriminatedUnion`.
   - Pros: Máxima DRY, futuro multi-template elegante; single source para countdown/guest logic.
   - Cons: Abstracción prematura — Novi solo tiene 1 template hoy, especulación; complejidad inicial alta (discriminated union Zod, variant props, CSS scoping por template); retrasa entrega de editorial-calida; requiere design doc extenso antes de code.
   - Effort: High (refactor + abstracción + tests).

### Recommendation

**Opción 1 — Nuevo template `editorial-calida-v1` aislado.** Razones:

- Alinea con objetivo explícito "manteniendo basic-event-v1 intacto" y vibe "elegante atemporal, no solo XV" → portabilidad exige nuevo namespace, no mutación.
- Registry ya diseñado para esto (`template TEXT CHECK`, `getTemplate` null-safe); migrar CHECK es 1 línea idempotente.
- `InvitationConfigSchema` extensible con campos `nullable().optional()` permite `editorStore.updateSection` sin rewrite; `publishableSchema` conserva `event.date + hero.title`.
- XV portable 1:1 confirmado: Hero gate, Intro story+guest, Reserve hora+countdown inline, Location filtrado, RSVP wa.me, PhotoShare QR, Footer monumental son secciones nuevas, no overrides. Countdown throttled y guest `?guest=` son islands Client aislables (`useEffect` ya existe en basic `Countdown.tsx`).
- Fonts: migrar de `@import` a `next/font/google` (`Playfair Display`, `DM Sans`) con `variable` CSS, coexistiendo con Geist; performance + no CLS.
- CSS: tokens editoriales como `:root` vars + scoping `.template-editorial-calida` para no contaminar basic; `noise` y `scroll-lock` con `js-ready` gate ya probado accesible.
- Riesgo controlado y PR sliceable (ver Risks).

**Qué portar tal cual:** tokens 7 colores, serif/sans, Hero 100dvh, Reserve grid 1.05fr/1px/0.95fr, countdown seps dorados, Location iframe filter, RSVP wa.me directo, PhotoShare QR rosa+pending, Footer overlay, reveal IO, noise, guest param 80ch, countdown aria-live throttled.

**Qué adaptar a RSC:** Hero gate `is-open` debe ser Client island (`"use client"` + `useState` + `useSearchParams`), no inline script Astro; `MusicPlayer` opcional fuera de MVP (requiere `musicUrl` nullable); QR `api.qrserver.com` evaluar proxy vs directo por CSP.

**Qué excluir en v1:** MusicPlayer autoplay (política navegador + a11y), `photoShareUrl` drive real (mock pending hasta evento), `venue` estructurado (reusar `location.name/address`).

### Risks

- **Theme schema overload:** Extender `themeSchema` con 7 campos sin `nullable().optional()` rompería validación de eventos `basic-event-v1` existentes → Mitigación: todos nuevos campos `z.string().nullable().optional()`, defaults en `editorial-calida-v1/theme.ts`.
- **CHECK constraint drift:** Olvidar migration `template IN (...)` deja inserts fallando silencioso (PG error) → Mitigación: migration dedicada + `isValidTemplateId` guard en Server Action `createEvent`.
- **Font CLS/performance:** `next/font` mal configurado (sin `display: swap` o variable) causa FOIT → Mitigación: `Playfair_Display({ subsets:['latin'], variable:'--font-serif', display:'swap' })` + `DM_Sans` igual, `globals.css` usa `var(--font-serif)`.
- **Countdown hydration mismatch:** `computeTimeLeft` con `Date.now()` en Server vs Client produce mismatch (SSR null vs Client tick) → Mitigación: Countdown como Client island con `useState(() => compute(target))` + `useEffect interval 1000ms`, render placeholder `—` en SSR.
- **Guest param SSR/CSR split:** `searchParams.get('guest')` en RSC no reactivo; reescritura `wa.me` debe ser Client → Mitigación: `GuestGreeting` y `RSVP` islands Client con `useSearchParams` (next/navigation) + sanitización 80ch + fallback.
- **Scroll-lock a11y:** `body.js-ready:not(.is-open) overflow:hidden` puede atrapar foco/teclado si JS falla → Mitigación: `js-ready` gate + `<noscript>` fallback + `aria-hidden` toggle + `firstHeading focus({preventScroll:true})` como en XV, test `prefers-reduced-motion`.
- **Noise performance:** `body::before` SVG turbulence full-viewport puede costar paint → Mitigación: `opacity .035`, `pointer-events:none`, test Lighthouse.
- **QR coupling:** `api.qrserver.com` externo sin SLA y CSP `img-src` → Mitigación: marcar PhotoShare como `is-pending` si `photoShareUrl` vacío, QR lazy + `next/image` unoptimized o proxy futuro.
- **Review budget:** 7 secciones nuevas + CSS + fonts + migration puede superar 400 líneas → Mitigación: stacked-to-main (PR1 template skeleton + registry + theme + migration; PR2 sections Hero/Intro/Reserve+Countdown; PR3 Location/RSVP/PhotoShare/Footer + polish).

### Ready for Proposal

Yes — Exploration completa, mapeo XV→Novi validado en código real, y recomendación clara (nuevo template aislado). Siguiente fase `sdd-propose` debe definir: scope `editorial-calida-v1` (7-8 secciones, 7 tokens, 2 fonts), non-goals (MusicPlayer autoplay, venue estructurado fuera de location), rollback (drop registry + revert migration), y dependencias (fonts, CHECK, guest param). Entregar `proposal.md` en `openspec/changes/novi-template-editorial-calida/`.

