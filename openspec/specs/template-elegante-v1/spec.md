# template-elegante-v1 Specification

## Purpose
Template #3 demo `elegante-v1`: prueba del mecanismo de registration-economy (issue #40) — entrada data-only (ADR-0002) que reusa las 7 secciones compartidas de `basic-event-v1` + el bespoke `gallery`, tema basic-style de 3 tokens de color + trío tipográfico defaults y `supportsGuestIdentity:false`. Creado vía `novi-template-3-demo` (2026-08-27): folder `src/templates/elegante-v1/` + 3 registros de una línea + 3 syncs de test-guard + migración CHECK pre-rows; cero edits de lógica de editor/renderer. Actualizado vía `astro-pattern-system` (2026-08-27): `theme.ts` gana defaults del trío (`fontSerif/fontSans/fontScript`); exención `musicUrl` con razón per-template.

## Requirements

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

### Requirement: Public Render and Generated Editor Editable

`elegante-v1` MUST renderizar públicamente vía la factory genérica (RSC + islands preservados) y MUST ser completamente editable en el editor generado, con CERO edits de lógica de editor/renderer (`lib/editor/**`, `BESPOKE_PANELS`, renderer dispatch): consumo vía `getTemplate`/`Object.keys`/`Record<TemplateId, …>` exhaustivo.

#### Scenario: Public render of third template

- GIVEN un evento con `template="elegante-v1"` publicado
- WHEN `app/[slug]/page.tsx` resuelve el renderer genérico
- THEN sirve la invitación con las 7 secciones en `renderOrder`, sin 404 y sin literales de template-id fuera de `src/templates/**`

#### Scenario: Editor fully editable

- GIVEN el editor `/admin/events/[id]/edit` con `template="elegante-v1"`
- WHEN `buildEditorModel(defs)` genera tabs/panels
- THEN todos los fields declarados son editables y guardables; `gallery` abre `GalleryPanel` bespoke

#### Scenario: Zero editor/renderer-logic edits

- GIVEN el diff del cambio
- WHEN grep de literales de template-id y revisión de `BESPOKE_PANELS`/`lib/editor/**`
- THEN cero coincidencias fuera de `src/templates/**`; sin modificaciones a paneles ni editor

### Requirement: Registration Economy

Añadir `elegante-v1` MUST requerir exactamente: folder `src/templates/elegante-v1/` + 3 registros estáticos de una línea (`registry.ts`, literal `TemplateIdSchema`, `COMPOSES` del renderer) + 3 syncs de test-guard (`definitions.test.ts` TEMPLATE_IDS/loadDefs/exemptions, `registry.test.ts` mapa COMPOSES local, `source-contracts.test.ts` case-6) + migración CHECK pre-rows. Los únicos pick-ups automáticos son parity y registration-economy (vía `Object.keys`).

#### Scenario: Economy verified by unit guards

- GIVEN los 3 registros y los 3 syncs aplicados
- WHEN corre `pnpm test`
- THEN registration-economy (entry.definitions ≡ módulo), parity y adapters↔renderOrder pasan con el tercer id

### Requirement: Pre-rows CHECK Migration

El cambio MUST incluir una migración Supabase que actualice `events_template_check` a los 3 ids: `drop constraint if exists` + `add constraint … check (template in ('basic-event-v1','editorial-calida-v1','elegante-v1'))` + `comment` + bloque `-- Rollback (down):` restaurando el CHECK de 2 ids. MUST ejecutarse pre-rows: 0 filas con `elegante-v1` antes del merge. Sin backfill, sin ALTER de columnas, sin RLS.

#### Scenario: CHECK accepts the three ids

- GIVEN la migración aplicada sobre el stack local
- WHEN se inserta un evento con cada uno de los 3 ids
- THEN los 3 insertan; un id no registrado es rechazado por el CHECK como segunda defensa

#### Scenario: Rollback restores two-id CHECK

- GIVEN la migración aplicada y 0 filas con `elegante-v1`
- WHEN se ejecuta el bloque `-- Rollback (down):`
- THEN `events_template_check` vuelve a los 2 ids originales; sin datos que limpiar