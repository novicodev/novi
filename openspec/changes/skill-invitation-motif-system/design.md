# Design: Motif System temático para invitation-design

## Technical Approach

Tabla en `know-how.md` §§2-3-7 consumida por `SKILL.md` Hard Rules + Output Contract. Sin runtime/tokens. Tema→ambient sin default. 1 motif/tarjeta heredado (palette+ambient+corners/frame+hero+checklist). Astro 100% (Lussiana/Susana validan); Novi deferred.

## Architecture Decisions

### D1 — Library como tabla en know-how.md

| Opción | Tradeoff | Decisión |
|--------|----------|----------|
| Tabla §§2-3-7 | 0 indirección, 1 archivo | **Elegida** |
| `motifs/*.json` | Dispersa, rompe §7.4 | Rechazada |
| Tokens Novi | Acopla, bloquea standalone | Deferred |

Reversible; 6 temas caben.

### D2 — Invariante 1 motif/tarjeta + 2+1 + herencia + sin default + asset CSS→SVG→gen

| Opción | Tradeoff | Decisión |
|--------|----------|----------|
| Hard Rule 2+1+herencia + "sin default stars"+checklist; asset CSS→SVG→generate | Falla visible si no elige; alinea §4; Lussiana 0 PNG | **Elegida** |
| Default stars / generate todo | Revive bug Liliana; pesado | Rechazada |

`ambient:none` (blush/lila) y `♪ faint .18` (terracotta) son valores explícitos; §2 heurística parametrizada por tema.

### D3 — Degradación standalone Astro 100%

| Opción | Tradeoff | Decisión |
|--------|----------|----------|
| `index.astro` CSS/SVG; muro opcional | Validado 18 commits | **Elegida** |
| Requerir Novi | Bloquea Phase 4 | Rechazada |

## Data Flow

```
Brief → Visual Interpretation (tema → row: palette/ambient/corners/hero/checklist/assetRule)
  → Art Direction (aplica row) → Architecture (index.astro) → Section Design (hereda) → QA checklist → Output Contract
```
Selección temprana; downstream hereda sin overrides.

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `SKILL.md` | Modify | Hard Rule sin default + 1 motif/tarjeta, 2+1, herencia; Output Contract checklist |
| `know-how.md` | Modify | §2 tabla 6×6; §3 `ambient:none`+`♪ .18`+herencia; §7 motif+checklist |
| `novi-adapter.md` | Verify | No change |
| `openspec/specs/**` | None | — |

## Interfaces / Contracts

```ts
type MotifEntry = {
  id: "noche-estrellada"|"jardin-rosas"|"lila-editorial"|"petalo-rosado"|"tierra-cancion"|"playo-bayou";
  palette: string[]; ambient: "stars-51+moons"|"butterflies-9→2+silhouette"|"none"|"faint-♪-0.18"|"hojas";
  corners: string; frame?: string; hero: string; assetRule: "CSS"|"SVG"|"generate"; checklist: string[];
};
// Invariante: 1 motif/tarjeta; 2+1 máx; z-index 0/pointer-events none/aria-hidden; herencia total
```

## Testing Strategy

| Layer | What | Approach |
|-------|------|----------|
| Unit | Tabla 6×6 + invariante vs §4 | Review |
| Integration | `astro build` por motif (blush sin PNG, terracotta ♪.18) | Build 700px |
| E2E | Brief sin tema → neutro sin stars | Simular brief |

No `pnpm test` — skill docs; build Astro + QA §7.12.

## Migration / Rollout

No migration. Rollback revert 2 archivos. 1 PR <400 líneas. `skill-registry` post-apply.

## Documentation Impact

- [x] No changes required — doc-review saltado (skill-only).

## Open Questions

- [ ] Playo/bayou ¿hojas generadas o CSS? — §2 en tasks
- [ ] Checklist inline vs apéndice §7 — inline

## Risks

| Riesgo | Mitigación |
|--------|------------|
| Over-decoración | Techo 2+1+1-motif + §4 warnings (D2) |
| Rosa vs lila | Champagne #e5c39a+offset vs feTurbulence+GoldenFrame |
| Estrellas default | Hard Rule sin default+checklist (D2) |
| Motif sin Novi | Standalone 100% (D4) |
