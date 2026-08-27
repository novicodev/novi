# Exploration — novi-template-3-demo

**Change**: `novi-template-3-demo` — Template #3 registration-economy demo + CHECK migration (GitHub issue #40, OPEN, label `status:approved` ya aplicado).
**Project**: novi — `/home/emflocar/novi` · branch `main` @ `2c9d583` (clean tree verificado).
**Date**: 2026-08-27. Modo artifact: openspec (este archivo) + engram `sdd/novi-template-3-demo/explore`.

---

## Executive Summary (ES)

El mecanismo de registro está probado y es genuinamente genérico: **cero literales de template-id en código de producción fuera de `src/templates/**`** (editor, renderer, admin y ruta pública resuelven vía `getTemplate`/`templateRegistry`/`Object.keys`), por lo que el acceptance "zero editor/renderer-logic edits" es alcanzable con: folder nuevo + 3 registros de una línea + migración CHECK. **Hallazgo crítico**: el claim del ADR-0002 de que "el definitions test picks the new entry up automatically" es solo parcial — `definitions.test.ts` (TEMPLATE_IDS + loadDefs if/else + EXEMPT_LEAF_KEYS/SECTIONS) y `registry.test.ts` (mapa COMPOSES local) y `source-contracts.test.ts` (case 6 pinea los 2 ids) requieren ediciones de TEST (guards, no lógica de editor/renderer). La migración CHECK es pre-rows segura (6 filas, ninguna con el id nuevo) y sigue el patrón `events_template_check` + notas de rollback en comentarios SQL. Template candidato: `elegante-v1`, reusando las sections compartidas de basic y el bespoke `gallery` — sin secciones nuevas, sin edits de editor.

---

## 1. Current template mechanism map

### 1.1 Registry — `src/templates/registry.ts` (54 L)
```ts
export const templateRegistry = {
  "basic-event-v1": BasicEventTemplate,
  "editorial-calida-v1": EditorialCalidaTemplate,
} as const;
export type TemplateId = keyof typeof templateRegistry;
export function getTemplate(id: string): TemplateEntry | null;   // null-safe
export function isValidTemplateId(id: string): id is TemplateId;
```
Entry fields (cada `templates/<id>/index.ts`, data-only ADR-0002): `id`, `name`, `defaultConfig`, `defaultTheme`, `renderOrder`, `definitions`, `supportsGuestIdentity: boolean`, `sections`.

### 1.2 TemplateIdSchema — `src/lib/validation/event.ts` L4
```ts
export const TemplateIdSchema = z.enum(["basic-event-v1", "editorial-calida-v1"]);
export const DEFAULT_TEMPLATE_ID = "basic-event-v1" as const;
```
Parity guard (registry.test.ts): `Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options` — drift en cualquier dirección falla `pnpm test` (el enum se actualiza ANTES de que el registry tenga el tercer id, o el test queda RED).

### 1.3 Renderer COMPOSES — `src/invitations/renderer/InvitationRenderer.tsx` L26-29
```ts
const COMPOSES: Record<TemplateId, TemplateCompose> = {
  "basic-event-v1": basicEventV1Compose,
  "editorial-calida-v1": editorialCalidaV1Compose,
};
```
`getRenderer(id)` → `RENDERERS[id]` | null (dispatch genérico sobre registry + Record estático; `Record<TemplateId, …>` es exhaustivo → TS obliga a añadir la entrada). Único importador de compose (ADR-0002 rule 2).

### 1.4 Template folder shape (requisito MUST)
| Archivo | Rol |
|---|---|
| `index.ts` | entry data-only (id/name/defaultConfig/defaultTheme/renderOrder/definitions/supportsGuestIdentity/sections) |
| `config.ts` | `defaultConfig: InvitationConfig` + `renderOrder` + `type SectionId` |
| `theme.ts` | `defaultTheme` (basic: 3 tokens `#111827/#6b7280/var(--font-geist-sans)`; editorial: 11 tokens) |
| `definitions.ts` | `ComponentDefinition<SectionId>[]` pura (imports solo `import type`) |
| `compose.tsx` | `{ adapters: Record<SectionId, (ctx)=>ReactNode>, wrap(children, config) }` |
| `sections/*` | opcional — basic reusa `src/components/invitations/sections/*` (Hero, Countdown, EventInfo, Gallery, Location, RSVP, Footer); editorial tiene las propias |

### 1.5 Editor schema-driven (verificación "no core edits")
`EditorClientWrapper.tsx`: `getTemplate(eventMeta.template)?.definitions` → `buildEditorModel(defs)` (puro, `src/lib/editor/generateEditorModel.ts`) → tabs/panels → `DefinitionSection` (fields) o `BESPOKE_PANELS[bespokeId]` (solo `gallery: GalleryPanel`). Preview: `getRenderer(eventMeta.template)`. Cero literales de template-id en código del editor. `CreateEventButton` y `admin/events/page.tsx` y `app/[slug]/page.tsx` derivan del registry (`Object.keys`/`getTemplate`/`supportsGuestIdentity`). `createEvent` (events.ts L67): `getTemplate(template)?.defaultConfig ?? basicDefaultConfig` — fallback defensivo, no condicional por template.

---

## 2. Completeness guard + exemptions

### `src/templates/definitions.test.ts` (412 L, suite de completitud)
- **`TEMPLATE_IDS = ["basic-event-v1", "editorial-calida-v1"]`** — const HARDCODEADA; iterada por `it.each` en: control enum, purity, e2e anchors, completeness, nullability pins, registration economy. **Debe añadirse el tercer id.**
- **`loadDefs(id)`** — if/else con imports dinámicos hardcodeados por template. **Debe añadirse una rama.**
- **`EXEMPT_LEAF_KEYS` / `EXEMPT_SECTIONS`** — Records por template. **Debe añadirse key para el tercero.**
- Exenciones documentadas existentes (sin keys nuevas para el demo):
  - SHARED_LEAF_EXEMPTIONS: `gallery` (bespoke), `musicUrl` (deferred), `event.slug` + `event.type` (identity leaves), `config_version` (machine-managed).
  - EDITORIAL_ONLY_LEAVES (12: intro.story, intro.guestLabel, photoShare.url, photoShare.pending, 8 tokens editoriales) — exentas SOLO para basic; un tercer template que reusa sections de basic necesita el mismo tratamiento (exención documentada, no nueva).
  - SHARED_SECTION_EXEMPTIONS: `footer` (empty section).
- **e2e anchor contract** itera `TEMPLATE_IDS` → el tercer template DEBE reusar los labels exactos `"Fecha"` (event.date), `"Título"` (hero.title), tab `"Hero"`, placeholder `"Georgia, serif"` (theme.fontFamily). Satisfecho reusando los fields compartidos.
- Registration-economy + parity: auto-detectan vía `Object.keys(templateRegistry)` — el ÚNICO pick-up automático real.

### `src/templates/registry.test.ts`
- **COMPOSES map local hardcodeado** (2 imports + 2 entradas) — **debe añadirse import + entrada** (el `it.each(Object.keys(COMPOSES))` de adapters↔renderOrder cubre el tercero automáticamente una vez en el map).
- guest-identity: loop genérico exige boolean en todo entry; las aserciones por-template solo cubren basic/editorial — sin cambios.

### `src/components/landing/source-contracts.test.ts` (case 6)
```ts
it("TemplateIdSchema.options deep-equals the two shipped templates", () => {
  expect([...TemplateIdSchema.options]).toEqual(["basic-event-v1", "editorial-calida-v1"]);
});
```
**Hidden coupling**: guard R8 del public-landing ("la landing no introduce templates nuevos" — spec public-landing L264). **Debe actualizarse** a 3 ids (es un update del pin, no una violación: la landing sigue sin introducir templates).

### Resumen guard: para quedar verde, un template nuevo requiere ediciones en 3 archivos de TEST + 3 registros de producción + migration. Ninguna es lógica de editor/renderer.

---

## 3. DB CHECK constraint + patrón de migración

### Estado actual
- Constraint: **`events_template_check`** sobre `public.events.template`.
- SQL vigente (00003): `check (template in ('basic-event-v1', 'editorial-calida-v1'))`.
- Historia: 00001 check inline auto-named; 00002 drop dinámico por `pg_constraint` lookup + recreate con nombre explícito + comment + rollback notes; 00003 `drop constraint if exists` + recreate (patrón = el de copiar).
- **Filas**: 6 totales (3 basic: draft+published; 3 editorial: draft) — **0 filas con el id nuevo** → migración pre-rows segura, rollback trivial.

### Patrón para template #3 (nueva migración `supabase/migrations/2026082700000X_<id>_check.sql`)
```sql
alter table public.events drop constraint if exists events_template_check;
alter table public.events
  add constraint events_template_check
  check (template in ('basic-event-v1', 'editorial-calida-v1', 'elegante-v1'));
comment on column public.events.template is 'Registry key — CHECK constraint only; no FK, no templates table (MVP). Valid: basic-event-v1, editorial-calida-v1, elegante-v1';
-- Rollback (down):
--   alter table public.events drop constraint events_template_check;
--   alter table public.events add constraint events_template_check check (template in ('basic-event-v1','editorial-calida-v1'));
```
- Convención de rollback del repo: bloques de comentario SQL `-- Rollback (down):` al pie (00002, todas las 0002500000x) + regla config.yaml `rules.proposal`: "Incluir plan de rollback para cambios con RLS o migraciones Supabase". Esta migración NO toca RLS (constraint aditivo) — igual lleva rollback notes.
- Sin backfill, sin ALTER de columnas, sin RLS policies. Verificación de verify: `0 filas con el id nuevo` antes de mergear.

---

## 4. Minimal template #3 sketch

### Id candidato
- **`elegante-v1`** — patrón `<name>-v1` (basic-event-v1, editorial-calida-v1); honra el ejemplo del ADR-0002 (`template-elegante-v1` sin el prefijo `template-` que no usan los ids reales). Alternativa: `clasico-v1`.

### Reuso vs autoría
| Pieza | Reuso | Autoría |
|---|---|---|
| Sections render | **SÍ** — `src/components/invitations/sections/*` compartidas (mismas que basic) | — |
| Bespoke gallery | **SÍ** — `{ kind: "bespoke", bespokeId: "gallery" }` (BESPOKE_PANELS ya la mapea) | — |
| Theme shape | **SÍ** — 3 tokens estilo basic (o import de basic/theme) | `theme.ts` propio (data) |
| defaultConfig shape | **SÍ** — ≈ config de basic | `config.ts` propio |
| definitions | Parcial — reusa los fields compartidos (mismos labels → anchors e2e OK) | `definitions.ts` propio (data) |
| compose.tsx | Parcial — adaptadores sobre sections compartidas + `wrap()` distintivo (className propio, sin var table tipo basic) | `compose.tsx` propio |
| `supportsGuestIdentity` | `false` (ningún adaptador consume identityName) | 1 línea |

### Archivos tocados (lista completa)
1. **NEW** `src/templates/elegante-v1/{index,config,theme,definitions,compose}.ts(x)`
2. `src/templates/registry.ts` — +1 import, +1 línea entry
3. `src/lib/validation/event.ts` — +1 literal en enum (antes que registry, o RED de parity)
4. `src/invitations/renderer/InvitationRenderer.tsx` — +1 import, +1 línea COMPOSES
5. **NEW** `supabase/migrations/2026082700000X_elegante_check.sql`
6. `src/templates/definitions.test.ts` — TEMPLATE_IDS + loadDefs branch + EXEMPT_LEAF_KEYS + EXEMPT_SECTIONS
7. `src/templates/registry.test.ts` — COMPOSES import + entry
8. `src/components/landing/source-contracts.test.ts` — case 6 options +1
9. (Docs, convención no gate) `features/invitations/README.md` — línea registry; **L40 "No DB change" queda stale** con la migración CHECK.

### ¿Requiere algún edit de editor/renderer-logic?
**NO** — verificado por grep: todos los sitios de consumo en producción (`CreateEventButton`, `admin/events/page.tsx`, `EditorClientWrapper`, `app/[slug]/page.tsx`, `events.ts`, `InvitationRenderer`) usan `getTemplate`/`templateRegistry`/`Object.keys`; `buildEditorModel`/`DefinitionField`/`controls.ts`/`fieldValues.ts` no contienen literales de template-id. El único límite: el template nuevo NO debe introducir un `bespokeId` nuevo (BESPOKE_PANELS solo mapea `gallery`) ni un SectionId que requiera componente nuevo (reusar las 7 compartidas).

### Hidden couplings (fuera del framing "3 registrations")
1. **`source-contracts.test.ts` case 6** pinea la lista de 2 ids — edición de TEST obligatoria no mencionada en el issue.
2. **`definitions.test.ts` loadDefs/TEMPLATE_IDS/exemptions** son wiring manual por template — el ADR-0002 ("picks the new entry up automatically") solo aplica a parity + registration-economy.
3. **Anchor e2e** se aplica a todo id en TEMPLATE_IDS → el template nuevo debe reusar los 4 anchors ("Fecha"/"Título"/"Hero"/"Georgia, serif").
4. **Acceptance "no new exemptions"**: satisfacible — el set de exenciones del template nuevo = SHARED + EDITORIAL_ONLY (idéntico a basic, documentado); NO se inventan keys nuevas.
5. E2E existentes sin pins de cantidad de templates (create-edit-publish/smoke no referencian ids) → sin ruptura e2e.

---

## 5. Git/archive state

- `main` **clean** @ `2c9d583` (`git status --porcelain` vacío; HEAD = 2c9d583 "docs(sdd): archive novi-component-definition-layer and sync capability specs").
- **Archive existe**: `openspec/changes/archive/2026-08-27-novi-component-definition-layer/` (archive.md + specs/{component-definitions,config-migration,invitation-editor,invitation-template,schema-driven-editor}) + pointer hermano `openspec/changes/archive/novi-component-definition-layer.md`. ADR-0002 (amended, recipe template #3) y ADR-0006 presentes en `docs/adr/`.
- **Issue #40** OPEN con label **`status:approved`** ya aplicado (pre-flight "Needs status:approved before PR" ya satisfecho) + `type:feature`, `priority:medium`.
- Baseline gates: `pnpm test` **425/425** verde en main (verificado corriendo la suite).

---

## Risks / gotchas

- **Narrativa "3 registrations" incompleta**: la verdad operativa es 3 registros de producción + ediciones en 3 archivos de test (guards). Si el proposal/apply lo ignora, `pnpm test` queda RED con sorpresa. Planear las ediciones de test como parte del scope (TDD RED→GREEN).
- **`definitions.test.ts` exemptions**: si el template nuevo reusa sections de basic, DEBE recibir la exención EDITORIAL_ONLY_LEAVES igual que basic (o definir los 12 leaves → no es "minimal"). Sin ella, el guard de completitud falla nombrando `intro.story` etc.
- **Doc drift**: `features/invitations/README.md` L40 dice "No DB change" — stale con la migración CHECK; el change debería corregirlo (1 línea) o quedará como warning de verify.
- **Pre-rows**: verificar `0 filas` con el id nuevo antes del merge (hoy 6 filas, ninguna con el id nuevo — trivially safe); rollback = drop/recreate del CHECK sin el id nuevo.
- **No tocar BESPOKE_PANELS ni `lib/editor/**`**: el template nuevo solo reusa `gallery`; introducir un bespokeId nuevo rompería el "zero edits".
- Presupuesto 400 líneas: estimación ~300-350 (folder data ~200 + tests ~80 + migration ~15 + registros ~10) → single PR sin chaining necesario (revisar en tasks).

---

## Next recommended

**sdd-propose** — inputs listos: id `elegante-v1` (validar con usuario), scope exacto (folder + 3 registros + migración + 3 archivos de test + 1 línea README), plan de rollback de la migración CHECK (regla config.yaml), acceptance "no new exemptions" alcanzable con el set documentado, delivery single-PR ~300-350 líneas (bajo presupuesto 400). Opcional en proposal: delta spec a `invitation-template`/`component-definitions` documentando el demo concreto y el wiring real de tests (corrige el overclaim del ADR-0002).