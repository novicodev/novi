# Proposal: Sistema de componentes configurable — tokens tipografía + 3 secciones shared + control `select` (Opción A)

## Intent
Extraer los patrones del corpus Astro (11 arquetipos, trío serif/sans/script, tokens semánticos) y hacerlos expresables en config: trío tipográfico como tokens, 3 secciones shared (MusicPlayer, InviteBlock, DetailsCards), control `select`. Novi ya tiene ~70% (shared components, `themeVars`, `compose.tsx`, definitions). Sin templates nuevos ni bump de `config_version`; composición por evento (B) descartada (no es patrón).

## Scope
### In
- **A1 Tipografía**: +`fontSerif/fontSans/fontScript` en `themeSchema` (`nullable().optional()`, aditivo) · slots `--invitation-font-*` en `themeVars.ts` · defaults 3 `theme.ts` · carga Google Fonts (OFL).
- **A2 3 secciones shared**: `MusicPlayer` (client, data-driven `musicUrl` → **levanta exemption** + pin) · `InviteBlock` (familia→nombres→CTA) · `DetailsCards` (`detalle; valor`→tarjetas). Consumo: editorial-calida-v1 gana MusicPlayer (corpus XV); Invite/Details ≥1 template (design).
- **A3 Control `select`**: amplía `ControlType` + `CONTROL_BEHAVIOR` (string-enum) + render + test exhaustivo. Variantes por evento = C.
- **A4 Utilidades `inv-*`** (name-shine, float-arrow) bajo `.template-*` (ADR-0003), con `prefers-reduced-motion`.

### Out
Composición por evento (B) · variantes venue/RSVP por evento (C) · CoverVideo (assets cliente) · templates nuevos · RLS/migraciones DB.

## Capabilities
### New
Ninguna — catálogo implícito (shared-primitives + definitions).

### Modified (delta spec cada uno)
- `invitation-template`: +3 tokens; "Single Source" · "Backward Compatibility Invariant" · "Template-Scoped Styling Contract" (slots font).
- `component-definitions`: enum +`select`; exemption `musicUrl` levantada (guard + pin dual-layer); cobertura 3 secciones.
- `shared-primitives`: "Shared Components" +3, criterio Arquitectura B.
- `schema-driven-editor`: "Field Value Semantics" + select · "Tabs and Controls" + render.

## Approach
Port del patrón probado (comportamiento shared + diseño por template + tokens vía `themeVars`). TDD estricto por slice. Corpus→Novi: ya portados Hero/gate, Intro/GuestGreeting, Event+Countdown, Venue/MapEmbed, RSVP, PhotoShare, Guest — nuevos: InviteBlock, DetailsCards, MusicPlayer — utilidades: name-shine, float-arrow.
**Git (ask-always)**: `feat/template-3-elegante-demo` **NO es ancestro de main** (PR #42 OPEN, 9 commits adelante) y este change toca `src/templates/{elegante-v1,…}` → confirmar: mergear PR #42 a main primero (recomendado) o construir sobre la rama.

## Review Workload Forecast
~600–900 L → **3 PRs chained (stacked-to-main), cada uno <400 L**: PR-1 A1 (~250 L) · PR-2 A2 + exemption + definitions (~350 L) · PR-3 A3 + A4 + deltas (~250 L).

## Affected Areas
| Área | Impacto |
|---|---|
| `src/lib/validation/invitation.ts` + `src/templates/themeVars.ts` + `*/theme.ts` (3) + tests | Mod — 3 tokens + slots font + defaults trío |
| `src/invitations/shared/components/{MusicPlayer,InviteBlock,DetailsCards}.tsx` | New |
| `editorial-calida-v1/{compose,definitions,index}.ts(x)` | Mod — MusicPlayer + renderOrder |
| `src/lib/editor/{definitions,controls,fieldValues}.ts` + tests | Mod — select |
| `src/templates/*/definitions.ts` (3) + guards | Mod — fields, exemption, pins |
| `src/app/globals.css` | Mod — utilidades `inv-*` |

## Risks
| Riesgo | Prob. | Mitigación |
|---|---|---|
| Base git incorrecta | Alta | Decisión ask-always antes de specs/apply |
| Fricción Astro→Next (is:inline→hooks; Tailwind v4 `in_srgb`) | Media | Patrón probado |
| Licencias (fotos/música de clientes) | Media | MusicPlayer data-driven; fuentes OFL |
| Invariante aditiva / guard | Baja | Keys nullable+optional; exemption con delta + guard |
| Presupuesto 400 L | Media | 3 PRs chained (forecast) |
| Autoplay audio | Media | Gate de apertura / toggle manual |

## Rollback Plan
Sin migraciones DB → revert por commit (PRs independientes). Blobs intactos (tokens null → defaults; `musicUrl` optional). Revertir PR-2 exige revertir la exemption (guard RED hasta ambos). `config_version` = 1.

## Documentation Impact
- ADR: nuevo "Sistema tipográfico" o amend ADR-0002 — decide doc-review.
- Feature docs: `features/invitations/README.md` (secciones + tokens tipografía).
- Otros: 4 delta specs. Sin doc de DB.

## Dependencies
Stack aprobado — sin tecnologías nuevas. Google Fonts OFL. Baseline: main `2c9d583` (425/425) o rama demo (435/435) según decisión git.

## Success Criteria
- [ ] A1: 3 tokens nullable; slots font emiten en wrapper; tests purity/fallback/ciclo-guard.
- [ ] A2: 3 secciones shared con unit tests; editorial-calida-v1 renderiza MusicPlayer; guard verde con exemption levantada; sin dead controls.
- [ ] A3: `select` con entrada exhaustiva en `CONTROL_BEHAVIOR` + render.
- [ ] A4: utilidades `inv-*` scoped, respetan `prefers-reduced-motion`.
- [ ] Gates verdes (`pnpm test`/lint/tsc/build/e2e); anchors intactos; `config_version` = 1.