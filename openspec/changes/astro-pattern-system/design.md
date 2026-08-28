# Design: Sistema de componentes configurable — tokens tipografía + 3 secciones shared + control `select` (Opción A)

## Technical Approach

Extender el mecanismo probado de `themeVars`/`compose`/definitions (ADR-0002) con: (A1) trío tipográfico `fontSerif/fontSans/fontScript` aditivo (14 tokens, `config_version` = 1) mapeado a 4 slots `--invitation-font-*` solo en la tabla editorial + carga runtime de Google Fonts (OFL) vía `FontLinks` (React 19 head-hoisting, `display=swap`); (A2) 3 componentes shared behavior-only (`MusicPlayer` client interacción-gated, `InviteBlock`, `DetailsCards`) + sección `music` editorial (renderOrder 7→8) que levanta la exemption de `musicUrl` con pin dual-layer; (A3) control `select` machinery-only (enum + `CONTROL_BEHAVIOR` + render + tests, cero instancias); (A4) utilidades `inv-name-shine`/`inv-float-arrow` hexless bajo `.template-*` con keyframes prefijados. Sin migraciones DB, sin bump de `config_version`; 3 PRs chained stacked-to-main. Basado en main `600e0fd` (PR #42 mergeado — sin riesgo git pendiente).

## Architecture Decisions

| # | Decision | Option | Tradeoff | Decisión |
|---|---|---|---|---|
| D1 | Posición `music` en renderOrder editorial | 6 slots candidatos | MusicPlayer es overlay flotante fijo (el orden solo afecta adapters/guard, no el layout) | Índice 6 (0-based), entre `photoShare` y `footer`: `['hero','intro','reserve','location','rsvp','photoShare','music','footer']` — exactamente el array del spec (pin 8) |
| D2 | Carga Google Fonts | next/font build-time vs link runtime `display=swap` | next/font es build-time: NO puede resolver valores por evento (el trío es config-driven); runtime link = sin bloquear primer render | **Runtime `display=swap`** vía `FontLinks` (RSC) en `wrap()` editorial; React 19 hoistea `<link>` a `<head>`. Skip-set `NEXT_FONT_FAMILIES` (Playfair, Instrument Sans/Serif, Geist Mono) evita doble descarga y honra "sin `@import googleapis`" (Playfair sigue en next/font). Solo editorial renderiza el loader (único template con tabla que consume slots) |
| D3 | Defaults del trío por template (todos OFL) | varios | aditivos/latentes hasta que una sección consuma el slot | editorial: `Playfair Display` / `DM Sans` / `Parisienne` (corpus XV) · basic: `Playfair Display` / `DM Sans` / `Great Vibes` · elegante: `Playfair Display` / `DM Sans` / `Great Vibes` (arquetipo script bella-bestia) |
| D4 | Shape `options` del `select` | `{value,label}[]` vs string[] | array de objetos = label ES + value estable; `string[]` pierde label | `options?: { label: string; value: string }[]` en `FieldDefinition`; `inputType: "select"`; helper puro `resolveSelectOptions` para cobertura de render sin DOM |
| D5 | Tablas themeVars basic/elegante | tabla compartida vs sin tabla | basic/elegante NO emiten custom properties (contrato "basic injects no custom properties", elegante hereda); tabla = emisión muerta | **Sin tabla nueva**: los 3 slots van solo a `EDITORIAL_THEME_VARS` (4 slots total con family); los defaults del trío en basic/elegante son datos declarativos (seed, futuros consumidores) |
| D6 | Consumidores InviteBlock/DetailsCards | editorial vs registry-only | renderOrder editorial está pineado a 8 (solo `music`); basic/elegante prohiben SectionIds nuevos | **Registry-only** este cambio: componentes shared + tests + docs; consumo = Opción C (variantes por sección) |
| D7 | Exemption `musicUrl` | per-template con razón nueva | editor necesita escribir la hoja raíz `musicUrl` → `FieldPath` excluye top-level scalars y `updateSection` hace shallow-merge de objetos (rompería en string) | Exención per-template "not consumed by this template's renderOrder" (basic/elegante); editorial DEFINE `musicUrl` (sección `music`). Soporte raíz: `RootScalarPath = "musicUrl"` en `FieldPath`, acción `updateRootValue` en editorStore, `readAtPath` bare-key |
| D8 | Valor de los tokens del trío | familia humana vs stack CSS | "Playfair Display" (humano) resuelve contra el @font-face de next/font; stack CSS rompería el loader | Token = **nombre de familia** (ej. "Playfair Display"); el slot emite ese valor; secciones lo usan en `font-family`; loader lo convierte a URL css2 |
| D9 | Utilidades A4 hexless | gradiente con `currentColor`/`transparent` | caso 4 source-contracts (0 hexes fuera de `.landing`) es vinculante | `inv-name-shine`: `background: linear-gradient(90deg, transparent, currentColor, transparent)` + `background-clip:text` + keyframes `inv-name-shine` (background-position) · `inv-float-arrow`: bounce translateY keyframes `inv-float-arrow`; ambos bajo `.template-*`, `prefers-reduced-motion` desactiva |

## Data Flow

### Secuencia 1 — Trío tipográfico: config → slots → carga de fuentes (flujo de edición/render)

```
Editor/DB (draft_config) ── theme {fontSans:"DM Sans"} ──► updateDraftConfig/publishEvent
   │  InvitationConfigSchema (14 tokens, nullable().optional(), config_version = 1, sin migrador)
   ▼
InvitationRenderer.getRenderer("editorial-calida-v1") → entry.renderOrder (8) → adapters → wrap(children, config)
   ▼
wrap(): themeVars(config.theme ?? defaultTheme, defaultTheme, EDITORIAL_THEME_VARS)
   │  firstNonNullish por cadena (evento → defaults) · ciclo-guard por slot (4)
   ▼
<div class="template-editorial-calida" style="--invitation-font-family:var(--font-serif);
     --invitation-font-serif:'Playfair Display'; --invitation-font-sans:'DM Sans';
     --invitation-font-script:'Parisienne'; …">
   │  + <FontLinks theme defaults/>  (React 19 hoistea <link> a <head>)
   ▼
resolveTrioFonts(theme, defaults) → skip NEXT_FONT_FAMILIES (Playfair ya en next/font)
   ▼
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans&display=swap"> (+preconnects)
   │  display=swap: primer paint con fallback; familias entran al resolver
   ▼
Secciones que consumen var(--invitation-font-sans) → font-family resuelve → sin bloqueo
```

### Secuencia 2 — musicUrl: definición → guard → render gating (flujo de edición/render)

```
definitions.test.ts pin dual-layer (iff): editorial.renderOrder incluye "music" ⇔ FieldDefinition musicUrl presente
   │  basic/elegante: exención per-template "not consumed by this template's renderOrder" (razón vieja "deferred" = stale)
   ▼
Editor editorial: buildEditorModel(defs) → tab "Música" → DefinitionField path "musicUrl"
   │  path sin "." → updateRootValue("musicUrl", value) → editorStore.config.musicUrl
   ▼
Renderer: renderOrder → adapter music → sections/Music.tsx → <MusicPlayer musicUrl={config.musicUrl} />
   │  MusicPlayer ("use client"): musicUrlPresent(url)? no → return null (cero nodo DOM)
   ▼
sí → botón flotante fijo (fixed bottom-6 right-6) + <audio src loop> — SIN autoplay al montar
   ▼
click usuario → setPlaying(true) → audio.play() (interaction gate, políticas autoplay)
   ▼
toggle reproduce/pausa · pulse con animate-pulse + motion-reduce:animate-none (respeto reduced-motion)
```

## File Changes

| File | Action | PR | Intent |
|---|---|---|---|
| `src/lib/validation/invitation.ts` | Mod | PR-1 | themeSchema +3 tokens (`z.string().nullable().optional()`, L50–63) |
| `src/templates/themeVars.ts` | Mod | PR-1 | export `firstNonNullish`; `EDITORIAL_THEME_VARS` +3 slots (`--invitation-font-serif/sans/script`, cadenas `["fontSerif"]` etc.); ciclo-guard genérico ya cubre los 4 |
| `src/templates/themeVars.test.ts` | Mod | PR-1 | defaults del trío en `EXPECTED_DEFAULTS`; caso "Font slots emitted" (override evento + fallback defaults); ciclo-guard extendido a los 4 slots; purity intacta |
| `src/templates/{basic,editorial,elegante}-v1/theme.ts` | Mod | PR-1 | +3 defaults del trío (+ tipos `ThemeConfig`); literal `fontFamily` de basic byte-idéntico (kept-as-is) |
| `src/invitations/shared/utils/fonts.ts` | Create | PR-1 | puros: `googleFontsCssUrl(family)`, `NEXT_FONT_FAMILIES`, `resolveTrioFonts(theme, defaults)` (evento → defaults → null) |
| `src/invitations/shared/utils/fonts.test.ts` | Create | PR-1 | encoding (+ → %2B/espacios), skip next/font, precedencia del trío |
| `src/invitations/shared/components/FontLinks.tsx` | Create | PR-1 | RSC: preconnects + stylesheet links deduped (`display=swap`); `null` si sin familias |
| `src/templates/editorial-calida-v1/compose.tsx` | Mod | PR-1 | `wrap()` + `<FontLinks theme={theme} defaults={defaultTheme} />` |
| `src/templates/*/definitions.ts` (3) | Mod | PR-1 | theme panel +3 fields trío (control `"text"`, nullable, placeholders "Playfair Display"/"DM Sans"/"Parisienne") — el guard exige definir (spec: "no exentas") |
| `src/templates/definitions.test.ts` | Mod | PR-1 | `toHaveLength(11)` → 14 (editorial theme); cobertura trío en los 3 (sin exenciones) |
| `src/invitations/shared/components/MusicPlayer.tsx` | Create | PR-2 | `"use client"`; `musicUrlPresent` early-return; botón flotante fijo + `<audio loop>`; gate click; `variant`/`className` para diseño inyectado |
| `src/invitations/shared/components/InviteBlock.tsx` | Create | PR-2 | props `familia/nombres[]/cta`; jerarquía familia→nombres→CTA; diseño vía className/variant |
| `src/invitations/shared/components/DetailsCards.tsx` | Create | PR-2 | `items: string[]` "detalle; valor" → tarjetas con símbolo; diseño vía className/variant |
| `src/invitations/shared/utils/{music,invite,details}.ts` | Create | PR-2 | puros: `musicUrlPresent`, `inviteSegments`, `parseDetailPairs` (+ tests) — patrón useCountdown (lógica pura testable, componente thin) |
| `src/templates/editorial-calida-v1/sections/Music.tsx` | Create | PR-2 | sección editorial: envuelve `MusicPlayer` con diseño editorial (var(--brand)/var(--accent-gold)) |
| `src/templates/editorial-calida-v1/config.ts` | Mod | PR-2 | renderOrder +`"music"` (índice 6, 8 secciones) |
| `src/templates/editorial-calida-v1/index.ts` | Mod | PR-2 | sections map +`music: "Music"` |
| `src/templates/editorial-calida-v1/compose.tsx` | Mod | PR-2 | adapter `music` |
| `src/templates/editorial-calida-v1/definitions.ts` | Mod | PR-2 | +definición sección `music` con field `musicUrl` (tab "Música", control text, nullable) |
| `src/lib/editor/definitions.ts` | Mod | PR-2 | `FieldPath` = `FieldPaths \| RootScalarPath` (`RootScalarPath = "musicUrl"` literal — `config_version` excluido, machine-managed) |
| `src/stores/editorStore.ts` | Mod | PR-2 | +acción `updateRootValue(key, value)` (set directo de scalar raíz, recomputa derived) |
| `src/lib/editor/fieldValues.ts` | Mod | PR-2 | `readAtPath`: `dot < 0` → `config[path]` (bare root) |
| `.../edit/DefinitionField.tsx` | Mod | PR-2 | commit: `path.indexOf(".") === -1` → `updateRootValue` (rama raíz antes del split) |
| `src/templates/definitions.test.ts` | Mod | PR-2 | exemption rework (SHARED_LEAF sin musicUrl; per-template con razón nueva), pin iff, L345 invertido (editorial define), L389 intacto (triangulación sintética), editable-surface +musicUrl |
| `src/lib/editor/definitions.ts` + `controls.ts` | Mod | PR-3 | `CONTROL_TYPES` +`"select"`; `FieldDefinition.options?`; `select: {inputType:"select", resolve, commit}` |
| `src/lib/editor/fieldValues.ts` | Mod | PR-3 | `resolveSelectOptions(field, config)` puro (options + valor actual + placeholder) |
| `.../edit/DefinitionField.tsx` | Mod | PR-3 | branch `control === "select"` → `<select>` con options + opción vacía si nullable |
| `src/lib/editor/fieldValues.test.ts` | Mod | PR-3 | entrada exhaustiva (loop existente auto-cubre), mapping inputType, resolve/commit select, selectOptions sin options |
| `src/app/globals.css` | Mod | PR-3 | utilidades `.template-* .inv-name-shine` / `.template-* .inv-float-arrow` + keyframes prefijados + `prefers-reduced-motion` + comentario doble-significado `inv-*`; hexless, cero self-references |
| `src/invitations/shared/template-utilities.test.ts` | Create | PR-3 | keyframes prefijados presentes + genéricos ausentes, scope `.template-*`, hexless en bloques inv-*, reduced-motion, sin self-refs |
| `docs/adr/0002…md` | Mod | PR-3 | L30 slots plural + mecanismo runtime; L35 slot consumido; L49 recipe step 2; L56 follow-up musicUrl consumido (≈6 L) |
| `features/invitations/README.md` | Mod | PR-3 | L40/L48 +`select`; L53 pin musicUrl dual-layer; bullet secciones shared + tokens trío |
| 6 delta specs → `openspec/specs/**` | Mod | PR-3 | sync en-slice (convención repo): invitation-template, component-definitions, shared-primitives, schema-driven-editor, template-editorial-calida, template-elegante-v1 |
| `src/templates/registry.test.ts` | Mod | PR-2 | (verificar) adapters↔renderOrder cubre `music` automáticamente vía tsc Record |

## Interfaces / Contracts

```ts
// src/lib/editor/definitions.ts (PR-2 + PR-3)
type RootScalarPath = "musicUrl"; // config_version excluido (machine-managed)
type FieldPath = FieldPaths | RootScalarPath;

type FieldDefinition = {
  // …(existente)
  /** string-enum de variantes (control:"select" — machinery-only en Opción A). */
  options?: { label: string; value: string }[];
};

// src/lib/editor/controls.ts (PR-3)
export const CONTROL_BEHAVIOR: Record<ControlType, ControlBehavior> = {
  // …(existente)
  select: { inputType: "select", resolve: resolveFieldValue, commit: commitFieldValue },
};

// src/invitations/shared/utils/fonts.ts (PR-1)
export function googleFontsCssUrl(family: string): string; // "DM Sans" → css2?family=DM+Sans&display=swap
export const NEXT_FONT_FAMILIES: ReadonlySet<string>;      // Playfair Display, Instrument Sans/Serif, Geist Mono
export function resolveTrioFonts(
  theme: Partial<ThemeTokens>, defaults: Partial<ThemeTokens>
): { serif: string | null; sans: string | null; script: string | null };

// src/stores/editorStore.ts (PR-2)
updateRootValue: (key: keyof InvitationConfig, value: string | boolean | null) => void;

// Exemptions (definitions.test.ts, PR-2)
SHARED_LEAF_EXEMPTIONS  // sin musicUrl
PER_TEMPLATE_LEAF_EXEMPTIONS = {
  "basic-event-v1":    [{ key: "musicUrl", reason: "not consumed by this template's renderOrder" }],
  "elegante-v1":       [{ key: "musicUrl", reason: "not consumed by this template's renderOrder" }],
  "editorial-calida-v1": [], // define musicUrl (sección music)
};
// Pin test: field musicUrl presente iff renderOrder incluye "music"
```

## TDD / Apply Sequencing (3 PRs chained, stacked-to-main, cada uno < 400 L)

```
PR-1 (A1 ≈ 270 L)   RED: themeSchema +3 → guard completa (uncovered fontSerif/fontSans/fontScript en 3 templates)
                    GREEN: +3 fields trío en 3 definitions.ts · themeVars slots + tests · 3 theme.ts defaults
                           FontLinks + utils + tests · editorial wrap · theme panel length 14
PR-2 (A2 + exemption ≈ 370 L) RED: sección music en renderOrder → adapters Record<SectionId> tsc ✗ + guard section sin def
                    GREEN: Music.tsx + adapter + definitions music/musicUrl · FieldPath widening + updateRootValue
                           + readAtPath bare-key + DefinitionField raíz · MusicPlayer/InviteBlock/DetailsCards + puros
                           · exemption rework + pin iff + L345 invertido
PR-3 (A3 + A4 + docs ≈ 260 L) RED: — (aditivo)  GREEN: select machinery + tests · utilidades inv-* + tests
                           · ADR-0002 amend + README + 6 delta specs sync
GATES  pnpm test + lint + tsc --noEmit + pnpm build + pnpm test:integration + pnpm test:e2e verdes por PR
```

## Migration / Rollout

**Sin migraciones DB — confirmado**: Opción A es schema-aditiva (themeSchema nullable) + código. `config_version` permanece `= 1` (ADR-0006: aditivo sin migrador, sin backfill, sin ALTER). Sin cambios RLS/CHECK/Storage. **Rollback = revert por PR** (stacked-to-main): PR-2 revert es atómico (exemption + field + sección juntos; el guard queda RED solo si se revierte a medias — un revert de PR completo evita el estado intermedio). Blobs intactos: trío `null` → defaults por template; `musicUrl` optional. A4 = revert CSS solo. No hay datos que limpiar.

## Testing Strategy

| Layer | What | How |
|---|---|---|
| Unit (`pnpm test`, node-env hermético) | Trío aditivo + slots | `themeVars.test.ts`: defaults expandidos, override evento, ciclo-guard 4 slots, purity |
| Unit | FontLinks | `fonts.test.ts`: `googleFontsCssUrl` encoding, skip `NEXT_FONT_FAMILIES`, `resolveTrioFonts` precedencia |
| Unit | Guard completitud | `definitions.test.ts`: exemption rework + razón per-template, pin iff (L345 invertido), stale con razón vieja, L389 intacto, nullability pins trío |
| Unit | Root-path soporte | `fieldValues.test.ts` + store: `readAtPath` bare key, commit `musicUrl`, `updateRootValue` recomputa derived |
| Unit | Shared components (machinery) | puros `musicUrlPresent`/`inviteSegments`/`parseDetailPairs` (patrón useCountdown: lógica pura testable, componente thin) |
| Unit | select machinery | entrada exhaustiva CONTROL_BEHAVIOR, inputType "select", resolve/commit, `resolveSelectOptions` sin options |
| Unit | A4 utilidades | `template-utilities.test.ts` (nuevo): keyframes `inv-name-shine`/`inv-float-arrow` presentes + genéricos ausentes, scope `.template-*`, bloques inv-* hexless, reduced-motion, cero self-refs |
| Guards existentes (deben quedar verdes) | A4 hexless/self-ref | `source-contracts.test.ts` casos 1 y 4 (0 hexes fuera de `.landing`; cero `--x: var(--x)`) |
| Guards existentes | anchors e2e | `Fecha`/`Título`/tab `Hero`/`Guardar`/`Publicar`/`"Georgia, serif"` intactos (BR-6); `TemplateIdSchema` parity; elegante-template-check sin cambio |
| E2E (`pnpm test:e2e`) | Sin specs nuevas | campos aditivos (`musicUrl`, trío, select-sin-instancia) no tocan anchors; render DOM de select/music se verifica por machinery + lint/tsc/build (mismo patrón que control `image` y Countdown render) |

## Open Questions

- Ninguna bloqueante. Notas: (1) el render DOM de `select` (sin instancias) y de MusicPlayer quedan cubiertos a nivel machinery (patrón repo sin jsdom) — un e2e del editor editorial con `musicUrl` es follow-up Opción C (mismo patrón [E] carried de cycles previos); (2) `updateRootValue` es la única mutación del store — alternativa considerada (widen `updateSection`) rechazada por romper el shallow-merge tipado.