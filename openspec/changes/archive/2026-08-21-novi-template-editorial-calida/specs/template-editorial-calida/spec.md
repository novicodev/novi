# template-editorial-calida Specification

## Purpose
Template aislado `editorial-calida-v1`: vibe crema/oliva/dorado serif, 7 tokens + 2 fonts + 7 secciones propias. No muta `basic-event-v1`. Diseño no compartido; comportamiento sí (shared-primitives).

## Requirements

### Requirement: Theme Tokens Editorial-Calida
The system MUST expose 7 colores + 2 fonts para `editorial-calida-v1` via `theme.ts` y CSS vars scoping `.template-editorial-calida`. Tokens MUST ser:

| Token | Value | Var |
|-------|-------|-----|
| bg-primary | #F7F5F0 | --bg-primary |
| bg-surface | #FFFFFF | --bg-surface |
| text-main | #3B2E2B | --text-main |
| text-muted | #6E5A44 | --text-muted |
| brand-primary | #4A5D36 | --brand |
| accent-gold | #D4AF37 | --accent-gold |
| accent-burgundy/pink | #6B1D2F/#F8E2E2 | --accent-burgundy/pink |

System MUST cargar `Playfair Display` (serif, headings) + `DM Sans` (sans, body) via `next/font/google` con `variable` + `display:swap`. System SHOULD declarar en `globals.css` `:root` + `.template-editorial-calida` sin contaminar `basic-event-v1`. System SHOULD incluir `body::before` noise SVG turbulence `opacity .035` + `pointer-events:none`.

#### Scenario: Tokens resolve to CSS vars
- GIVEN `editorial-calida-v1/defaultTheme` con 7 valores
- WHEN template renderiza con clase `.template-editorial-calida`
- THEN computed styles exponen `--bg-primary:#F7F5F0` etc. y Hero/Intro usan `var(--bg-primary)`

#### Scenario: Fonts via next/font not @import
- GIVEN `layout.tsx` importa `Playfair_Display({variable:'--font-serif', display:'swap'})` y `DM_Sans`
- WHEN página carga
- THEN no hay `@import googleapis`, CLS 0 y fallbacks no FOIT; `globals.css` usa `var(--font-serif)`

#### Scenario: No leak to basic
- GIVEN evento `basic-event-v1`
- WHEN verifica `getComputedStyle`
- THEN no aplica `--bg-primary` editorial ni noise extra; basic usa `--invitation-primary #111827`

### Requirement: Section Contract editorial-calida-v1
The system MUST definir `editorial-calida-v1/renderOrder = ['hero','intro','reserve','location','rsvp','photoShare','footer']` (7) y MAPPear cada id a componente en `templates/editorial-calida-v1/sections/*`. Componentes MUST ser propios del template, no compartidos automáticamente. Layout editorial-calida MUST permitir composición visual propia.

Secciones MUST cumplir:
- Hero: 100dvh gate `data-open-invitation`, `is-open` Client island, first-heading focus.
- Intro: story + GuestGreeting `Para {guest}` (guest via shared util).
- Reserve: hora gigante `clamp(4rem,14vw,7rem)` + countdown grid `1.05fr/1px/0.95fr` con seps diagonales dorados.
- Location: iframe filtrado `saturate(0.8) contrast(1.05) grayscale(.1)`, address/name de `location`.
- RSVP: `wa.me` directo `data-whatsapp-number/message/fallback`.
- PhotoShare: QR rosa `api.qrserver.com` + estado pending si `photoShareUrl` vacío, lazy.
- Footer: foto + overlay `color-mix 78%` monumental.

#### Scenario: Render order respected
- GIVEN `editorial-calida-v1/renderOrder`
- WHEN factory renderiza `InvitationConfig` completa
- THEN secciones aparecen en ese orden exacto; añadir sección solo toca `renderOrder` + nuevo componente

#### Scenario: Hero gate accessible
- GIVEN Hero 100dvh con `body.js-ready:not(.is-open){overflow:hidden}`
- WHEN usuario activa `data-open-invitation`
- THEN `is-open` se setea, scroll desbloquea, focus va a heading, `aria-hidden` toggle

#### Scenario: Reserve countdown inline
- GIVEN `targetDate` futuro
- WHEN Reserve renderiza
- THEN muestra hora gigante + grid countdown con seps dorados; countdown throttled por shared hook

#### Scenario: PhotoShare pending state
- GIVEN `photoShareUrl` null/vacío
- WHEN PhotoShare renderiza
- THEN muestra estado `is-pending` sin QR; con URL muestra QR rosa lazy

### Requirement: Editorial Motion & Progressive Enhancement
The system MUST implementar reveal `data-reveal` + `IntersectionObserver` + `prefers-reduced-motion` (desactiva si reduce). System MUST usar `js-ready` gate + `<noscript>` fallback para scroll-lock. System SHOULD usar `html:has()` progressive donde disponible.

#### Scenario: Reveal respects motion preference
- GIVEN `prefers-reduced-motion:reduce`
- WHEN observer detecta `data-reveal`
- THEN no aplica transición; contenido visible inmediato

#### Scenario: Scroll-lock noscript fallback
- GIVEN JS deshabilitado
- WHEN Hero gate no carga
- THEN página scrolleable (sin `js-ready`), contenido accesible vía `<noscript>`
