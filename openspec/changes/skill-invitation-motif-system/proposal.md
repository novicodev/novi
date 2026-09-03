# Proposal: Motif System temático para invitation-design

## Intent

Liliana v1 plana→12 parches editorial (GoldenFrame, textura, shine, hero, wash, stars 3 capas, lunas, mapa, countdown, reveals, FAB, footer). Usuario: "las estrellas sería algo ocasional". Motif Library: el tema elige ambient, no estrellas hardcoded. +2 motivos reales: Lussiana (rosa empolvada sin ambient) y Susana (terracotta con muro-canción), validados git.

## Scope

### In Scope
- Motif Library `know-how.md` §§2-3-7 **≥6 temas**: noche estrellada (51★+lunas+fugaces, Liliana), jardín/rosas (butterflies 9→2+silhouette+multi-rose, Danna), lila/editorial (feTurbulence+GoldenFrame sin ambient), **pétalo-rosado/blush (Lussiana)** palette #b87f8d/#d9a4b0/#e5c39a/ivory, ambient none, corners hard-offset 10px #ecd5c2, hero linear 135deg rosa, shine 4.5s, FAB dual, sin PNG — `invitacion-lussiana/src/pages/index.astro:305` 10 commits, **tierra-canción/terracotta (Susana)** palette #4C2D1F/#B07B5C/#DCCDB4/#96702B, ambient ♪ .18 + border 3px terracotta→sand, hero radial terra, muro Supabase `susana_songs`+localStorage — `invitacion-susana/src/pages/index.astro:363` + migrations, playo/bayou (hojas).
- Invariante: 1 motif/tarjeta, 2 esquinas + 1 ambient máx.
- `SKILL.md` Hard Rules + Output Contract: kit y motif obligatorios.
- Checklist por tema.

### Out of Scope
- Repos XV (liliana/lussiana/susana pusheados).
- Código Novi (`src/templates/**`, tokens) deferred.
- Nuevas migraciones DB.

## Capabilities

> Fuera de `openspec/specs/`. Sin spec Novi; `novi-motif-tokens` follow-up.

### New Capabilities
- None

### Modified Capabilities
- None

## Approach

(1) SKILL.md Hard Rule+Contract; (2) know-how §2 tabla tema→ambient/palette+heurística CSS/SVG/generate+social; §3 `ambient:none` y `♪ faint`; §7 pipeline checklist. Refs: Liliana + Lussiana `:305` 10c + Susana `:363` 8c `susana_songs`.

## Affected Areas

| Area | Impact | Desc |
|------|--------|------|
| `SKILL.md` | Modified | Hard Rules+Contract |
| `know-how.md` | Modified | §§2/3/7 ≥6 |
| `novi-adapter.md` | None | Verificación |
| `openspec/specs/**` | None | — |
| `*-xv` | None | Excluidos |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Motif sin soporte Novi | Med | Astro standalone 100% |
| Over-decoración | Med | Techo 2+1 + 1-motif + §4 |
| Default estrellas | Low | tema→motif sin default |
| Rosa vs lila | Low | pétalo=champagne+shadows, lila=feTurbulence+Frame |

## Rollback Plan

Revert 2 archivos skill. Sin DB/specs. XV intactos.

## Documentation Impact

### Architecture Docs
- [x] No changes required

### ADR
- [x] Not required — reversible. ADR futuro si Motif→tokens.

### Feature Documentation
- [x] No changes required

### Other Documentation
- [x] None — `skill-registry` post-apply.

## Dependencies

- Skill v1.0 + Liliana/Lussiana/Susana pulidas.
- Stack Novi sin cambios.

## Success Criteria

- [ ] SKILL.md exige kit+motif sin default estrellas
- [ ] know-how §§2-3-7 ≥6 temas+herencia+checklist
- [ ] Pétalo-rosado: champagne+ambient:none+offset+FAB dual
- [ ] Tierra-canción: espresso/terracotta+♪ .18+muro spec
- [ ] 1-motif/2+1 sin contradicción §4
- [ ] novi-adapter compatible Astro 100% CSS
- [ ] XV sin commits
