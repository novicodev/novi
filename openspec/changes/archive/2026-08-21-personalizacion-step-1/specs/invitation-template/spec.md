# Delta for invitation-template

## ADDED Requirements

### Requirement: Registry as Single Data Source

`templateRegistry` MUST ser data-only: `templates/*/index.ts` exporta labels/`renderOrder`/`defaultConfig`/tema sin componentes; composición en `templates/*/compose.tsx` (adapter por `SectionId` + `wrap()`), importado SOLO por el renderer (bundle client sin secciones). Fuera de `src/templates/**`, lookups de ids/labels/opciones/defaultConfig MUST venir de `getTemplate(id)`/registry exports. `lib/validation/event.ts` MUST exportar `DEFAULT_TEMPLATE_ID`.

#### Scenario: Admin surfaces derive from registry

- GIVEN eventos con ambos ids
- WHEN admin list/edit y CreateEventButton resuelven etiquetas, opciones y config inicial; seed: `getTemplate(t)?.defaultConfig ?? basicDefaultConfig`
- THEN proviene del registry; cero literales fuera de `src/templates/**`

### Requirement: TemplateIdSchema ↔ Registry Parity Guard

`TemplateIdSchema` MUST permanecer `z.enum` estático (literal inference intacta). Un test MUST afirmar `Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options`; la deriva MUST fallar `pnpm test`. CHECK de DB sin cambios.

#### Scenario: Parity green

- GIVEN enum y registry sincronizados
- WHEN corre el parity test
- THEN pasa

#### Scenario: Drift caught

- GIVEN template nuevo solo en registry
- WHEN corre `pnpm test`
- THEN falla nombrando el drift

### Requirement: Backward Compatibility Invariant

MUST NOT cambiar `InvitationConfigSchema` ni formas jsonb; sin migraciones. Blobs existentes MUST validar y renderizar; ruta defaults (tokens null) ⇒ markup byte-idéntico (hexes pre-verificados).

#### Scenario: Blob renders identically

- GIVEN blob previo con theme parcialmente null
- WHEN valida y renderiza en ruta defaults
- THEN validación Zod igual, markup byte-idéntico (gate lint+tsc+build)

## MODIFIED Requirements

### Requirement: Renderer Factory with RSC + Islands

The system MUST implementar `getRenderer(id | null | undefined)` → componente `{config, preview?}` | `null`. Resuelve `templateRegistry[id]`, compone iterando `entry.renderOrder` en orden exacto vía adapter map (función por `SectionId` en compose.tsx) y aplica `entry.wrap(children, config)` inyectando `themeVars(config.theme ?? defaultTheme)`. Preserva RSC + islands `"use client"` (`Countdown`, `GuestGreeting`, `WhatsAppRSVP`). Prohibido hardcodear ids o default a basic-event-v1: id inválido ⇒ `null`; `/[slug]` hace `notFound()`. Wrapper duplicado eliminado.
(Previously: switch manual; default a basic; renderOrder nunca iterado.)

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

- GIVEN renderOrder editorial (7 SectionIds)
- WHEN el renderer itera adapters
- THEN salida ≡ orden del array; añadir sección = entrada renderOrder + adapter

#### Scenario: Adapter map completeness

- GIVEN cualquier template registrado
- WHEN corren tests unitarios
- THEN `Object.keys(adapters)` deep-equals `renderOrder`

#### Scenario: RSC pure with islands throttled

- GIVEN la factory renderiza editorial
- WHEN SSR e hidratación ocurren
- THEN servidor renderiza Hero/Intro/Location/Footer; cliente hidrata Countdown/GuestGreeting/RSVP

### Requirement: Template-Scoped Styling Contract

Tema config-driven: mapper puro `themeVars(theme)` (`src/templates/themeVars.ts`) produce CSS custom properties que `wrap()` aplica en la raíz del wrapper con `?? defaultTheme` por token. `globals.css` MUST NOT declarar tokens por template (conserva noise/Reveal/scroll-lock). El mapper MUST ser determinístico y sin mutar su input. Debe evitar ciclos: valor `var(--x)` MUST NOT escribirse en `--x` del mismo elemento (trap `--font-serif`); nombres distintos o sanitización. Token null/ausente ⇒ `defaultTheme`. El wrapper conserva `.template-{id}`.
(Previously: tokens fijos en globals.css; config.theme editorial ignorado.)

#### Scenario: Vars from config at wrapper

- GIVEN `config.theme.bgPrimary = "#ABCDEF"`
- WHEN `themeVars` produce objeto y `wrap()` lo aplica
- THEN incluye `{"--bg-primary": "#ABCDEF"}` en la raíz (unidad cubre objeto; visual vía build)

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
- THEN no escribe `--font-serif` en ese elemento (nombre distinto/sanitizado); caso unitario dedicado
