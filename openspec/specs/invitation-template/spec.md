# invitation-template Specification

## Purpose
Registro tipado de templates y definición de `basic-event-v1` + `editorial-calida-v1` + `elegante-v1`. Prueba de extensibilidad sin tabla `templates` y contrato Zod compartido con renderer puro y factory RSC + islands. Source of truth actualizado vía `novi-template-editorial-calida` (2026-08-21) y `personalizacion-step-1` (2026-08-21): registry data-only como fuente única de superficies admin, factory genérica iterando `renderOrder`, styling config-driven vía `themeVars`. Actualizado vía `novi-landing-editorial` (2026-08-23): ciclo de la variable Geist declarado (literal colgante kept-as-is en registry data, placeholder del editor `"Georgia, serif"`). Actualizado vía `novi-component-definition-layer` (2026-08-27): `config_version` embebida en el blob con migrador puro forward-only y evolución de schema estrictamente aditiva (ver ADR-0006). Actualizado vía `novi-template-3-demo` (2026-08-27): registry 3 ids (`elegante-v1` demo); parity/CHECK notes corregidos; añadir template incluye migración CHECK pre-rows. Actualizado vía `astro-pattern-system` (2026-08-27): trío tipográfico `fontSerif/fontSans/fontScript` aditivo (14 tokens); slots `--invitation-font-*`; defaults del trío en los 3 `theme.ts`; `config_version` intacta (= 1); carga de fuentes Google Fonts (OFL) config-driven.

## Requirements

### Requirement: Typed Template Registry (String Key)
The system MUST expose `const templateRegistry = { "basic-event-v1": BasicEventTemplate, "editorial-calida-v1": EditorialCalidaTemplate, "elegante-v1": EleganteV1Template } as const` con `TemplateId = keyof typeof templateRegistry`. Event `template TEXT` MUST resolver vía registry en código, no vía FK. Registry MUST ser fuente única para renderer factory y validación.

#### Scenario: Resolve template for renderer
- GIVEN `event.template="basic-event-v1"`, `"editorial-calida-v1"` o `"elegante-v1"`
- WHEN `getTemplate(event.template)` o `getRenderer(templateId)` resuelve registry
- THEN retorna `sections` y `defaultConfig` tipados sin query DB

#### Scenario: Unknown key handled gracefully
- GIVEN `template="not-registered"`
- WHEN se resuelve
- THEN retorna `null` y la UI muestra `notFound()` sin crash

#### Scenario: Add second template without table
- GIVEN nueva entrada `"editorial-calida-v1"` en `templateRegistry`
- WHEN se despliega
- THEN eventos pueden usar nuevo key sin ALTER TABLE (CHECK separado)

### Requirement: basic-event-v1 Section Contract
The system MUST definir `basic-event-v1` con secciones ordenadas `['hero','countdown','eventInfo','gallery','location','rsvp','footer']` y cada `SectionId` mapeado a un componente.

#### Scenario: Render order respects registry
- GIVEN `basic-event-v1.renderOrder`
- WHEN `InvitationRenderer` itera secciones
- THEN renderiza en ese orden exacto; añadir sección requiere solo actualizar registry

#### Scenario: Add template with pre-rows CHECK migration
- GIVEN nueva entrada `"elegante-v1"` en `templateRegistry`
- WHEN se despliega
- THEN eventos pueden usar el nuevo key sin ALTER de columnas ni tabla `templates`; la migración CHECK pre-rows actualiza `events_template_check`

### Requirement: InvitationConfigSchema Single Source

The system MUST centralizar `InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme, intro?, photoShare?, musicUrl?, config_version })` en `lib/validation/invitation.ts` e inferir `type InvitationConfig = z.infer<typeof InvitationConfigSchema>`. Toda validación MUST importar de ahí. `config_version` MUST ser `z.number().int().default(1)` en la raíz: blobs sin versión validan con `1`. `themeSchema` MUST extender a **14 tokens** todos `z.string().nullable().optional()`: `primaryColor, secondaryColor, fontFamily, bgPrimary, bgSurface, textMain, textMuted, brandPrimary, accentGold, accentBurgundy, accentPink, fontSerif, fontSans, fontScript`. El trío tipográfico (`fontSerif/fontSans/fontScript`) MUST ser aditivo (`nullable().optional()`, mecanismo ADR-0006) y MUST NOT provocar bump de `config_version` (permanece `= 1`, sin paso de migrador). Subsistemas opcionales `intro: {story, guestLabel}`, `photoShare: {url, pending}`, `musicUrl: string|null` MUST ser `nullable().optional()` con defaults en template, MUST NOT romper validación `basic-event-v1`. `publishableSchema` MUST permanecer `event.date && hero.title.trim()` únicamente.
(Previously: 11 tokens editoriales enumerados; sin trío tipográfico.)

#### Scenario: Editor and publish share schema

- GIVEN `InvitationConfigSchema` actualizado
- WHEN editor y `publishEvent` importan
- THEN ambos validan idéntico contrato sin duplicación; basic sin nuevos campos pasa

#### Scenario: Gallery constraints validated by Zod

- GIVEN `gallery.images` con 13 URLs
- WHEN valida `InvitationConfigSchema`
- THEN falla con `GALLERY_LIMIT_EXCEEDED` (máx 12)

#### Scenario: Extended theme nullable backwards compatible

- GIVEN `draft_config` existente con `theme:{primaryColor:"#111827"}`
- WHEN valida contra el schema
- THEN pasa (campos nuevos undefined/null válidos por `nullable().optional()`)

#### Scenario: Trio additive without version bump

- GIVEN un blob persistido con `theme:{primaryColor:"#111827"}` y sin keys del trío
- WHEN valida contra el schema post-cambio
- THEN pasa con `config_version=1` y trío `null` → defaults por template; sin migrador, sin backfill, sin ALTER; el test de chain-completitud queda intacto

#### Scenario: Guest/music optional

- GIVEN `config.intro.guestName` o `musicUrl` ausentes
- WHEN valida
- THEN pasa; `publishableSchema` no los exige

#### Scenario: Un-versioned blob defaults to 1

- GIVEN un blob persistido sin `config_version`
- WHEN parsea
- THEN pasa con `config_version=1`

### Requirement: Pure InvitationRenderer with Server/Client Islands
The system MUST implementar `InvitationRenderer` como componente puro que recibe `{ config: InvitationConfig, preview?: boolean }` y MUST NOT ejecutar queries. Secciones `Hero, EventInfo, Location, Footer` MUST ser Server Components; `Countdown, Gallery, RSVP` MUST ser `"use client"` islas.

#### Scenario: Public page composes RSC + islands
- GIVEN `app/[slug]/page.tsx` (RSC) hace `supabase → published_config → <InvitationRenderer config={...} />`
- WHEN se renderiza
- THEN `Hero/EventInfo/Location/Footer` renderizan en servidor y `Countdown/Gallery/RSVP` hidratan como islas sin convertir toda la invitación en Client

#### Scenario: Editor reuses same renderer via client boundary
- GIVEN editor Client con `draftConfig` en Zustand
- WHEN `<ClientWrapper><InvitationRenderer config={draftConfig} preview /></ClientWrapper>` renderiza
- THEN mismo árbol visual que la pública; cambiar `hero.title` actualiza preview sin fetch

### Requirement: Renderer Factory with RSC + Islands

The system MUST implementar `getRenderer(id | null | undefined)` → componente `{config, preview?}` | `null`. Resuelve `templateRegistry[id]`, compone iterando `entry.renderOrder` en orden exacto vía adapter map (función por `SectionId` en compose.tsx) y aplica `entry.wrap(children, config)` inyectando `themeVars(config.theme ?? defaultTheme)`. Preserva RSC + islands `"use client"` (`Countdown`, `GuestGreeting`, `WhatsAppRSVP`). Prohibido hardcodear ids o default a basic-event-v1: id inválido ⇒ `null`; `/[slug]` hace `notFound()`. Wrapper duplicado eliminado.
(Previously: el escenario "renderOrder iteration invariant" fijaba el renderOrder editorial en 7 SectionIds.)

#### Scenario: Factory dispatches correct template

- GIVEN `template="editorial-calida-v1"`
- WHEN la factory compone
- THEN orden editorial por renderOrder, nunca basic

#### Scenario: Factory null-safe

- GIVEN id `null`/`undefined`/`""`/`"basic-event-v2"`
- WHEN resuelve
- THEN retorna `null`, sin default implícito

#### Scenario: Unknown template → 404

- GIVEN fila con template no registrado (defensa)
- WHEN `/[slug]` resuelve el renderer
- THEN `notFound()`; bloque fallback basic eliminado

#### Scenario: renderOrder iteration invariant

- GIVEN renderOrder editorial (8 SectionIds, incluye `music`)
- WHEN el renderer itera adapters
- THEN salida ≡ orden del array; añadir sección = entrada renderOrder + adapter
(Previously: 7 SectionIds.)

#### Scenario: Adapter map completeness

- GIVEN cualquier template registrado
- WHEN corren tests unitarios
- THEN `Object.keys(adapters)` deep-equals `renderOrder`

#### Scenario: RSC pure with islands throttled

- GIVEN la factory renderiza editorial
- WHEN SSR e hidratación ocurren
- THEN servidor renderiza Hero/Intro/Location/Footer; cliente hidrata Countdown/GuestGreeting/RSVP

### Requirement: Template-Scoped Styling Contract

Tema config-driven: mapper puro `themeVars(theme)` (`src/templates/themeVars.ts`) produce CSS custom properties que `wrap()` aplica en la raíz del wrapper con `?? defaultTheme` por token. `globals.css` MUST NOT declarar tokens por template (conserva noise/Reveal/scroll-lock). El mapper MUST ser determinístico y sin mutar su input. Fonts MUST mapear a los slots `--invitation-font-*`: `--invitation-font-family` (familia general) **y** los nuevos `--invitation-font-serif`, `--invitation-font-sans`, `--invitation-font-script` (trío tipográfico), cada uno por cadena de preferencia `firstNonNullish`. Debe evitar ciclos: valor `var(--x)` MUST NOT escribirse en `--x` del mismo elemento (trap `--font-serif`); el ciclo-guard MUST cubrir los 4 slots; `--font-serif` (Playfair) nunca reescrito. Token null/ausente ⇒ `defaultTheme`. El wrapper conserva `.template-{id}`.
(Previously: fonts mapeaban exclusivamente al slot reservado `--invitation-font-family`.)

#### Scenario: Vars from config at wrapper

- GIVEN `config.theme.bgPrimary = "#ABCDEF"`
- WHEN `themeVars` produce objeto y `wrap()` lo aplica
- THEN incluye `{"--bg-primary": "#ABCDEF"}` en la raíz (unidad cubre objeto; visual vía build)

#### Scenario: Font slots emitted at wrapper

- GIVEN `config.theme.fontSans = "DM Sans"` y `fontSerif`/`fontScript` null
- WHEN `themeVars` produce objeto y `wrap()` lo aplica
- THEN emite `--invitation-font-sans` con el valor configurado y los demás slots con defaults del trío del template; `--invitation-font-family` sigue emitiendo `fontFamily`

#### Scenario: Mapper purity

- GIVEN mismo tema consultado dos veces
- WHEN invoca `themeVars`
- THEN salidas deep-equal e input sin mutación

#### Scenario: Null token falls back

- GIVEN `theme.bgPrimary = null` o ausente
- WHEN se mapea
- THEN emite `defaultTheme.bgPrimary` (#F7F5F0), nunca undefined

#### Scenario: Font-cycle avoided

- GIVEN `fontFamily = "var(--font-serif)"`
- WHEN se mapea fontFamily
- THEN no escribe `--font-serif` en ese elemento (nombre distinto/sanitizado); caso unitario dedicado, extendido a los 4 slots `--invitation-font-*`

### Requirement: Registry as Single Data Source

`templateRegistry` MUST ser data-only: `templates/*/index.ts` exporta labels/`renderOrder`/`defaultConfig`/tema sin componentes; composición en `templates/*/compose.tsx` (adapter por `SectionId` + `wrap()`), importado SOLO por el renderer (bundle client sin secciones). Fuera de `src/templates/**`, lookups de ids/labels/opciones/defaultConfig MUST venir de `getTemplate(id)`/registry exports. `lib/validation/event.ts` MUST exportar `DEFAULT_TEMPLATE_ID`.

#### Scenario: Admin surfaces derive from registry

- GIVEN eventos con ambos ids
- WHEN admin list/edit y CreateEventButton resuelven etiquetas, opciones y config inicial; seed: `getTemplate(t)?.defaultConfig ?? basicDefaultConfig`
- THEN proviene del registry; cero literales fuera de `src/templates/**`

### Requirement: TemplateIdSchema ↔ Registry Parity Guard

`TemplateIdSchema` MUST permanecer `z.enum` estático (literal inference intacta). Un test MUST afirmar `Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options`; la deriva MUST fallar `pnpm test`. CHECK de DB actualizado por migración pre-rows al añadir un template (ver `event-management`).

#### Scenario: Parity green

- GIVEN enum y registry sincronizados
- WHEN corre el parity test
- THEN pasa

#### Scenario: Drift caught

- GIVEN template nuevo solo en registry
- WHEN corre `pnpm test`
- THEN falla nombrando el drift

### Requirement: Backward Compatibility Invariant

The schema MUST evolucionar solo ADITIVAMENTE: toda key raíz nueva MUST ser `.optional()` o llevar `.default()`, de modo que blobs existentes MUST seguir validando y renderizando sin migración de DB y sin cambio de forma jsonb. Las formas de columna MUST NOT cambiar (sin ALTER TABLE para config). Cambios no-aditivos (remover/renombrar keys) MUST venir acompañados de un bump de `config_version` más un caso de migrador antes de mergear.
(Previously: schema frozen — MUST NOT change `InvitationConfigSchema` in any way; no migrations of any kind.)

#### Scenario: Blob renders identically

- GIVEN blob previo sin `config_version` (theme parcialmente null)
- WHEN el migrador procesa y renderiza en ruta defaults
- THEN validación pasa con `config_version=1`; markup byte-idéntico (gate lint+tsc+build)

#### Scenario: Additive key non-breaking

- GIVEN un blob viejo almacenado
- WHEN el schema agrega `config_version` (default 1)
- THEN la validación pasa sin backfill de datos ni migración

#### Scenario: Breaking change gated

- GIVEN una propuesta de remover/renombrar una key
- WHEN se revisa
- THEN MUST rechazarse sin bump de `config_version` + caso de migrador (forward-only chain afirmado en tests del migrador)

### Requirement: Declared Font-Variable Lifecycle (post novi-landing-editorial)

Tras retirar el import `Geist` del root layout (`novi-landing-editorial`), la variable `--font-geist-sans` MUST considerarse inexistente. El literal de registry data `defaultTheme.fontFamily = "var(--font-geist-sans)"` (`src/templates/basic-event-v1/theme.ts`) MUST permanecer tal cual (kept-as-is) — **solo ese literal**: el cambio `astro-pattern-system` añade los defaults del trío (`fontSerif/fontSans/fontScript`) a los 3 archivos `src/templates/*/theme.ts`; el literal `fontFamily` en sí permanece byte-idéntico. Con la variable sin definir la declaración resulta invalid-at-computed-value-time, de modo que `font-family` hereda la fuente base reparada del documento (Instrument Sans) — subsumido por el cambio visible ya declarado de reparación de tipografía base, sin ninguna otra mutación visual. El input "Fuente" del editor admin (`EditorClientWrapper.tsx`) MUST presentar como placeholder un ejemplo neutro válido (`Georgia, serif`) en lugar de la referencia muerta. Los tests MUST NOT asumir que `--font-geist-sans` existe.
(Previously: el archivo `theme.ts` quedaba completamente intacto; ahora gana los defaults del trío salvo el literal `fontFamily`.)

#### Scenario: Dangling literal inherits repaired base font

- GIVEN `basic-event-v1` con `defaultTheme.fontFamily="var(--font-geist-sans)"` y la variable sin definir
- WHEN renderiza una invitación en ruta defaults
- THEN la font-family inválida hereda la base documental (Instrument Sans); sin crash y sin otro cambio visual

#### Scenario: Registry data stays untouched except trio defaults

- GIVEN `src/templates/basic-event-v1/theme.ts`
- WHEN aplica el cambio
- THEN el literal `fontFamily` permanece idéntico (boundary ADR-0002: `src/templates/**` fuera de alcance); el archivo gana los defaults del trío `fontSerif/fontSans/fontScript`
(Previously: el archivo permanecía 100% intacto.)

#### Scenario: Editor placeholder shows valid example

- GIVEN el input "Fuente" del editor `/admin/events/[id]/edit`
- WHEN inspecciona su placeholder
- THEN muestra `"Georgia, serif"` y ya no `"var(--font-geist-sans)"`

#### Scenario: No hidden dependency on the dead var

- GIVEN las suites de contratos y parity tests
- WHEN corren post-cambio
- THEN pasan sin requerir `--font-geist-sans`; `TemplateIdSchema.options` ≡ `["basic-event-v1","editorial-calida-v1","elegante-v1"]`

### Requirement: Typography Trio Font Loading (Google Fonts OFL)

El trío tipográfico (`fontSerif/fontSans/fontScript`) MUST cargarse desde Google Fonts — familias OFL (Playfair Display, DM Sans, Parisienne/Great Vibes según template) — como único asset nuevo del cambio. Design MUST registrar el mecanismo de carga (next/font build-time vs link runtime `display=swap`) en la amendación de ADR-0002; si se elige carga runtime, MUST aplicarse sin bloquear el primer render y MUST resolver los valores del trío por template (config-driven, no familias hardcodeadas). Cualquier familia nueva MUST ser OFL de Google Fonts.

#### Scenario: Trio loads without blocking render

- GIVEN template editorial-calida-v1 con defaults del trío
- WHEN renderiza la invitación pública
- THEN las familias del trío cargan vía Google Fonts (OFL) y las secciones que consumen `--invitation-font-*` resuelven; el primer render no se bloquea