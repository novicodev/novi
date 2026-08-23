# template-editorial-calida Specification

## Purpose
Template aislado `editorial-calida-v1`: vibe crema/oliva/dorado serif, 7 tokens + 1 font propia + 7 secciones propias. No muta `basic-event-v1`. Diseño no compartido; comportamiento sí (shared-primitives). Actualizado vía `personalizacion-step-1` (2026-08-21): resolución de tokens config-driven vía wrapper injection (`themeVars`), no stylesheet; ciclo CSS eliminado y Playfair activo. Actualizado vía `novi-landing-editorial` (2026-08-23): DM Sans retirado del layout — Playfair es la única font propia del template.

## Requirements

### Requirement: Theme Tokens Editorial-Calida

The system MUST exponer los mismos 7 colores + 1 font propia para `editorial-calida-v1`:

| Token | Value | Var |
|-------|-------|-----|
| bg-primary | #F7F5F0 | --bg-primary |
| bg-surface | #FFFFFF | --bg-surface |
| text-main | #3B2E2B | --text-main |
| text-muted | #6E5A44 | --text-muted |
| brand-primary | #4A5D36 | --brand |
| accent-gold | #D4AF37 | --accent-gold |
| accent-burgundy/pink | #6B1D2F/#F8E2E2 | --accent-burgundy/--accent-pink |

La resolución MUST ser config-driven: `wrap()` inyecta en el wrapper root `.template-editorial-calida` el objeto generado por `themeVars(config.theme ?? defaultTheme)` — vars wrapper-injected, no stylesheet. MUST NOT declarar el bloque de tokens en `globals.css` (conserva noise `body::before` opacity .035 + pointer-events:none). Fonts: Playfair Display (serif headings) via `next/font/google` `display:swap` es la única font propia del template — tras eliminar el self-reference `--font-serif: var(--font-serif)` de globals.css, Playfair MUST aplicar efectivamente a headings serif. DM Sans fue retirado del layout en `novi-landing-editorial` (cero consumidores verificados; ninguna sección editorial lo usaba): el body hereda la fuente base reparada del documento (Instrument Sans). Cambio visible declarado: los tokens editoriales almacenados en DB, hoy ignorados, pasan a aplicar — filas con valores ≠ defaults cambian apariencia (es la corrección, no una regresión). Basic no consume ninguna var editorial.
(Previously: la oración de fonts enumeraba «Playfair Display + DM Sans via next/font/google display:swap» y el encabezado decía «+ 2 fonts»; `novi-landing-editorial` retira DM Sans — cero consumidores — dejando a Playfair como única font propia del template.)

#### Scenario: Tokens resolve via wrapper injection

- GIVEN `editorial-calida-v1/defaultTheme` completo
- WHEN `wrap()` aplica themeVars sobre `.template-editorial-calida`
- THEN computed styles exponen `--bg-primary:#F7F5F0` etc.; Hero/Intro consumen `var(--bg-primary)`

#### Scenario: Stored tokens now apply

- GIVEN fila editorial con `bgPrimary="#123456"` almacenado
- WHEN renderiza la página pública
- THEN usa `#123456`, no el hardcode anterior (comportamiento nuevo intencional)

#### Scenario: Playfair applies once cycle fixed

- GIVEN layout carga `Playfair_Display({variable:'--font-serif', display:'swap'})`
- WHEN la página renderiza headings serif
- THEN font-serif resuelve a Playfair (sin self-reference invalidante); sin `@import googleapis`

#### Scenario: No leak to basic

- GIVEN evento `basic-event-v1`
- WHEN verifica estilos
- THEN ninguna var editorial definida por el wrap editorial le afecta; basic lee `config.theme` inline por sección (`--invitation-primary` era var muerta sin consumidores y sale del contrato)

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
