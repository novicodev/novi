# Tasks: Motif System temático para invitation-design

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 130–170 (additions) / ~180 con deletions |
| 400-line budget risk | Low |
| Chained PRs recommended | No |
| Suggested split | Single PR (2 archivos) |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: No
Chained PRs recommended: No
Chain strategy: stacked-to-main
400-line budget risk: Low

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | Motif Library completo (SKILL.md + know-how §§2-3-7) | PR 1 | Base: main; incluye build QA §7.12; single PR <400 |
| — | MVP fast-track (tasks 1.1 + 2.1) | — | No es PR separado: orden de ejecución para desbloquear invitación YA |

> **MVP — para invitación inmediata (sin esperar merge completo):** Completa **1.1 + 2.1** (~40 líneas). Con eso el próximo brief ya usa Motif Library manual: tabla §2 elige row → palette/ambient/corners/hero. Resto de tasks pulen invariantes y QA.

## Phase 1: Foundation — Hard Rules SKILL.md

- [x] 1.1 Añadir Hard Rules Motif a `SKILL.md` — regla "1 motif/tarjeta + techo 2+1 + herencia + sin default stars + asset CSS→SVG→generate" (~15 líneas). Dep: ninguna. **MVP**
- [x] 1.2 Actualizar Output Contract en `SKILL.md` — exigir `kit + motif` + checklist por tema en output (~10 líneas). Dep: 1.1

## Phase 2: Core — Motif Library tabla §2

- [x] 2.1 Crear tabla 6×6 en `references/know-how.md` §2 — rows: noche-estrellada / jardín-rosas / lila-editorial / pétalo-rosado / tierra-canción / playo-bayou con cols palette/ambient/corners/frame/hero/assetRule (~60 líneas). Dep: 1.1 **MVP**
- [ ] 2.2 Añadir heurística parametrizada por tema en §2 — cuándo genera vs SVG vs CSS por row + diferencia rosa (champagne+offset #e5c39a) vs lila (feTurbulence+GoldenFrame) (~15 líneas). Dep: 2.1

## Phase 3: Integration — Ambient + Pipeline §§3/7

- [ ] 3.1 Actualizar `references/know-how.md` §3 — valores explícitos `ambient:none` (blush/lila) y `♪ faint .18` (terracotta) + regla herencia total + z-index/pointer-events/aria-hidden (~20 líneas). Dep: 2.1
- [ ] 3.2 Actualizar pipeline `references/know-how.md` §7 — Visual Interpretation consume row (palette/ambient/corners/hero/checklist) + QA checklist por motif (~15 líneas). Dep: 2.1, 3.1
- [ ] 3.3 Verificar `references/novi-adapter.md` — confirmar "No change", standalone Astro 100% compatible (~0 líneas, solo review). Dep: 3.2

## Phase 4: Verification + Guía manual

- [ ] 4.1 QA build — `astro build` por motif (blush sin PNG, terracotta ♪.18) + brief sin tema → neutro sin stars (~5 líneas verificación, no código). Dep: 2.1, 3.1, 3.2
- [ ] 4.2 Actualizar `skill-registry` post-apply si cambia trigger (no-op esperado). Dep: 3.2

## Dependencias (resumen)

```
1.1 → 1.2
1.1 → 2.1 → 2.2
2.1 → 3.1 → 3.2 → 3.3
2.1 + 3.1 + 3.2 → 4.1
3.2 → 4.2
MVP path: 1.1 → 2.1 (desbloquea uso manual inmediato)
```

## Uso manual inmediato (antes de merge)

Copia la tabla de `design.md` Interfaces/MotifEntry como guía:
`Brief → elige row (ej: pétalo-rosado → #b87f8d/#d9a4b0/#e5c39a/ivory, ambient none, corners hard-offset 10px #ecd5c2, hero linear 135deg rosa)` → aplica row en Art Direction → hereda en secciones → QA 2+1 check.
