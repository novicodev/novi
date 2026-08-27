# Delta for public-landing

## MODIFIED Requirements

### Requirement: Source-Contract Guard Suite

Una suite vitest (`src/components/landing/source-contracts.test.ts`; lecturas fs relativas a la raíz del repo) MUST guardar los contratos fuente siguientes; cualquier deriva MUST fallar `pnpm test`:

| # | Caso | Aserción |
|---|------|----------|
| 1 | Sin props self-referencing | Cero declaraciones `--x:` cuyo valor referencie `var(--x)` en globals.css |
| 2 | Ownership de font vars | `variable:"--font-serif"` exactamente 1 vez (Playfair) y cero `--font-serif:` en globals.css; `variable:"--font-instrument-serif"` exactamente 1 vez, nunca reasignada |
| 3 | js-ready prohibido | String `js-ready` ausente bajo `src/components/landing/` y en page.tsx |
| 4 | Hex confinado | Todo hex crudo de globals.css dentro del bloque `.landing {…}` (brace-depth scan; ≥4 dentro, 0 fuera) |
| 5 | Moodboard ausente | `!exists("public/moodboard.html")` ∧ snapshot presente (change folder o glob archivado) |
| 6 | TemplateIdSchema intacto | `TemplateIdSchema.options` deep-equals the shipped template ids (registry parity — the landing introduces none) |
| 7 | Pureza de landing | Cero directivas `"use client"` bajo `src/components/landing/**` |

(Previously: el caso 6 hardcodeaba el array de 2 ids — churn por cada template nuevo; ahora wording registry-derived.)

#### Scenario: Self-reference guard detects violation

- GIVEN globals.css con `--font-sans: var(--font-sans)` (estado pre-cambio)
- WHEN corre caso 1
- THEN falla nombrando la declaración; tras eliminarla pasa con cero matches

#### Scenario: Font ownership guarded

- GIVEN layout.tsx y globals.css
- WHEN corren caso 2
- THEN pasa solo si Playfair es dueño único de `--font-serif` e Instrument Serif vive solo en `--font-instrument-serif`

#### Scenario: js-ready guard

- GIVEN directorio landing + page.tsx
- WHEN corre caso 3
- THEN pasa solo si `js-ready` no aparece en ninguna fuente de la landing

#### Scenario: Hex guard

- GIVEN globals.css
- WHEN corre caso 4
- THEN pasa solo con ≥4 hexes dentro del bloque `.landing` y 0 fuera

#### Scenario: Moodboard guard archive-proof

- GIVEN repo post-deletion
- WHEN corre caso 5
- THEN exige archivo ausente en `public/` Y snapshot localizable aunque el change folder ya esté archivado

#### Scenario: Template parity unaffected

- GIVEN registry y TemplateIdSchema
- WHEN corre caso 6
- THEN deep-equal de options frente a los ids shipped (3 tras `elegante-v1`); la landing no introduce templates nuevos

#### Scenario: Purity guard

- GIVEN `src/components/landing/**`
- WHEN corre caso 7
- THEN pasa solo con cero `"use client"` en todo el árbol