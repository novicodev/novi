# Delta for template-elegante-v1

## Purpose (updated)

Template #3 demo `elegante-v1`: prueba del mecanismo de registration-economy (issue #40) — entrada data-only (ADR-0002) que reusa las 7 secciones compartidas de `basic-event-v1` + el bespoke `gallery`, tema basic-style de 3 tokens de color + trío tipográfico defaults y `supportsGuestIdentity:false`. Creado vía `novi-template-3-demo` (2026-08-27): folder `src/templates/elegante-v1/` + 3 registros de una línea + 3 syncs de test-guard + migración CHECK pre-rows; cero edits de lógica de editor/renderer. Actualizado vía `astro-pattern-system` (2026-08-27): `theme.ts` gana defaults del trío (`fontSerif/fontSans/fontScript`); exención `musicUrl` con razón per-template.

## MODIFIED Requirements

### Requirement: Elegante-v1 Data-Only Template Entry

The system MUST expose `elegante-v1` en `templateRegistry` como entrada data-only (ADR-0002): `index.ts` (id/name/renderOrder/defaultConfig/supportsGuestIdentity/sections), `config.ts`, `theme.ts`, `definitions.ts` (solo `import type`), `compose.tsx` (adapters + `wrap()`). MUST ser id `<name>-v1`, tema basic-style de 3 tokens de color (`primaryColor`/`secondaryColor`/`fontFamily`) + defaults del trío tipográfico (`fontSerif`/`fontSans`/`fontScript` en `theme.ts`), `supportsGuestIdentity: false`, y `definitions` alcanzables vía registry sin imports de editor/renderer.
(Previously: "tema basic-style de 3 tokens" sin el trío tipográfico.)

#### Scenario: Registry parity with three ids

- GIVEN `templateRegistry` con `basic-event-v1`, `editorial-calida-v1` y `elegante-v1`
- WHEN corre el parity test (`Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options`)
- THEN pasa con los 3 ids; deriva en cualquier dirección falla `pnpm test`

#### Scenario: Data-only purity

- GIVEN `src/templates/elegante-v1/*` tras el cambio
- WHEN resuelve imports y JSON round-trip
- THEN cero exports de componentes/funciones; `definitions` deep-equals la importación directa del módulo

#### Scenario: Trio defaults present without breaking purity

- GIVEN `src/templates/elegante-v1/theme.ts` post-cambio
- WHEN inspecciona el tema
- THEN el tema conserva los 3 tokens de color y gana `fontSerif`/`fontSans`/`fontScript` (aditivos, nullable); `config_version` permanece `= 1`

### Requirement: Shared Section Reuse with Documented Exemptions

`elegante-v1` MUST reusar las 7 secciones compartidas (`hero,countdown,eventInfo,gallery,location,rsvp,footer` — mismas de `basic-event-v1`) y el bespoke `gallery` existente (`BESPOKE_PANELS` ya la mapea). MUST NOT introducir SectionId ni bespokeId nuevos. El guard de completitud MUST pasar con el set de exenciones documentado de basic (SHARED_LEAF + EDITORIAL_ONLY_LEAVES + SHARED_SECTION) — sin keys nuevas inventadas como exenciones: las keys del trío (`fontSerif/fontSans/fontScript`) están DEFINIDAS en `theme.ts`, no exentas. `musicUrl` conserva exención con la razón per-template "not consumed by this template's renderOrder" (elegante no incluye la sección `music`; la razón "deferred" shared se retira — ver component-definitions). Los anchors e2e (`"Fecha"`, `"Título"`, tab `"Hero"`, placeholder `"Georgia, serif"`) MUST satisfacerse reusando los fields compartidos.
(Previously: `musicUrl` heredaba la exención shared "deferred"; el wording era "sin keys nuevas" sin matizar keys definidas vs exentas.)

#### Scenario: Completeness green with documented exemptions

- GIVEN `definitions.test.ts` con `EXEMPT_LEAF_KEYS["elegante-v1"]` = set de basic (gallery, event.slug/type, config_version, 12 editorial-only leaves) con `musicUrl` como exención per-template (razón "not consumed by this template's renderOrder") y `EXEMPT_SECTIONS["elegante-v1"]` = `["footer"]`
- WHEN corre el guard de completitud
- THEN cero leaves/sections descubiertos sin definición ni exención; sin keys nuevas inventadas como exenciones (las keys del trío están definidas, no exentas)
(Previously: `musicUrl` en el set con la razón shared "deferred".)

#### Scenario: E2E anchors hold

- GIVEN el contrato de anchors itera `TEMPLATE_IDS` incluyendo `elegante-v1`
- WHEN `loadDefs("elegante-v1")` resuelve
- THEN pinea `Fecha` (event.date), `Título` (hero.title), tab `Hero`, placeholder `Georgia, serif`