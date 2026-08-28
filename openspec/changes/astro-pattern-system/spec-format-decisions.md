# Spec format decisions — astro-pattern-system

Bindings recorded by sdd-spec so design/apply don't guess. The 6 delta specs live at
`openspec/changes/astro-pattern-system/specs/{domain}/spec.md` (repo convention: deltas stay in
the change folder until archive; live `openspec/specs/**` is NOT edited in this phase).

## Domain delta files

| Domain | File | Sections |
|---|---|---|
| invitation-template | `specs/invitation-template/spec.md` | Purpose (updated) · MODIFIED ×4 (Single Source, Renderer Factory, Styling Contract, Font-Variable Lifecycle) · ADDED ×1 (Typography Trio Font Loading) |
| component-definitions | `specs/component-definitions/spec.md` | MODIFIED ×2 (FieldDefinition Shapes, Definition Completeness Guard) |
| shared-primitives | `specs/shared-primitives/spec.md` | MODIFIED ×1 (Shared Components +3) · ADDED ×1 (inv-* utilities, A4) |
| schema-driven-editor | `specs/schema-driven-editor/spec.md` | MODIFIED ×1 (Definition-Driven Tabs and Controls) |
| template-editorial-calida | `specs/template-editorial-calida/spec.md` | Purpose (updated) · MODIFIED ×2 (Theme Tokens, Section Contract) |
| template-elegante-v1 | `specs/template-elegante-v1/spec.md` | Purpose (updated) · MODIFIED ×2 (Data-Only Entry, Shared Section Reuse) |

## Wording pins (exact strings apply must reproduce)

- **invitation-template**: "14 tokens" (Single Source); token list = 11 existing + `fontSerif, fontSans, fontScript`; `config_version` MUST stay `= 1` (no migrador, ADR-0006); slot names `--invitation-font-family`, `--invitation-font-serif`, `--invitation-font-sans`, `--invitation-font-script`; "fontFamily literal remains byte-identical" (kept-as-is scoped to the literal ONLY — the 3 `theme.ts` files gain trio defaults).
- **component-definitions**: control enum = `text|textarea|color|date|time|toggle|image|select`; exemption reasons: `gallery` = bespoke panel (sola exención shared); `musicUrl` per-template = **"not consumed by this template's renderOrder"** (basic/elegante); editorial MUST define it (sección `music`). `select` = machinery-only in Opción A (enum + CONTROL_BEHAVIOR + render + test exhaustivo; `options` MAY en la forma; cero instancias de campo — variantes = Opción C).
- **template-editorial-calida**: renderOrder 8 con `music`; "Playfair default serif (ya no única font)"; tabla de 7 colores intacta.
- **template-elegante-v1**: "3 tokens de color + trío tipográfico defaults"; "sin keys nuevas **inventadas como exenciones**" (el trío está definido, no exento).
- **schema-driven-editor**: cláusula musicUrl INVERTIDA ("MUST ganar control en templates con sección consumidora; MUST NOT en templates sin ella"); `select` render como dropdown string-enum, aditivo, sin tocar anchors.

## Anchor references (apply must not guess — verified this phase)

- `src/templates/definitions.test.ts`:
  - ~L174 `SHARED_LEAF_EXEMPTIONS` — `musicUrl` reason "deferred — no consuming renderer section; must NOT gain a control in v1" → reemplazada por exención per-template (basic/elegante) con la razón nueva; editorial define `musicUrl`.
  - ~L345 `it("no template defines a musicUrl control in v1 (deferred — dead surface)")` — invertir/scope: editorial SÍ define; basic/elegante NO.
  - ~L389 `expect(missing).toContain("musicUrl")` (triangulación sintética) — `musicUrl` resuelve para editorial; mantener aserción negativa solo para template no-consumidor.
  - `staleExemptions` (razones portadoras) — la razón vieja "deferred" sin reemplazo per-template falla como stale.
- `src/lib/validation/invitation.ts` L50–63 — themeSchema trio (nullable+optional, aditivo, sin bump; verificado aditivo).
- `src/templates/themeVars.ts` — slots font en la tabla por template (hoy solo `EDITORIAL_THEME_VARS` tiene `--invitation-font-family`; basic/elegante necesitan tabla o tabla compartida — decisión de design); ciclo-guard cubre los 4 slots; `--font-serif` ownership (Playfair) intacto.
- `src/templates/*/theme.ts` (3) — defaults del trío; `basic-event-v1/theme.ts` literal `fontFamily="var(--font-geist-sans)"` byte-idéntico.
- `src/app/globals.css` — utilidades `inv-*` bajo `.template-*`; hexless + sin self-references (source-contracts.test.ts casos 1 y 4); keyframes `inv-name-shine`/`inv-float-arrow` (prefijados).
- E2E anchors intactos: `Fecha` / `Título` / tab `Hero` / `Guardar` / `Publicar` / `"Georgia, serif"` — no se tocan (BR-6).

## Decisions delegated to design (spec no pines)

- Posición exacta de `music` dentro del array de renderOrder editorial (pin: 8 secciones, incluye `music`).
- Mecanismo de carga Google Fonts: next/font build-time vs runtime `display=swap` link → registrar en la amendación de ADR-0002 (doc-review finding #8).
- Defaults exactos del trío por template (editorial: Playfair serif; sans/script por template).
- `options` en FieldDefinition para `select`: MAY en la forma; sin instancias en Opción A.
- Qué template consume `InviteBlock`/`DetailsCards` (≥1 por proposal; design decide; shared-primitives no pines).
- Tablas de `themeVars` para basic/elegante (solo editorial tiene tabla hoy).