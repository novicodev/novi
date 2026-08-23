# Archive Report — novi-landing-editorial

**Change**: `novi-landing-editorial` — Landing editorial pública en `/` (marfil/tinta monocromo, Instrument Sans + itálicas puntuales de Instrument Serif, crossfade CSS puro de universos, StorySteps/GalleryGrid/ClosingCta, cero JS de cliente salvo `<Reveal />`) que reemplaza el redirect de 5 líneas a `/admin/events`. Repara el ciclo `--font-sans: var(--font-sans)` app-wide; tokens de marca confinados al bloque `.landing` (ADR-0003); moodboard snapshot-then-deletion.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-23
**Mode**: `openspec` (filesystem fuente primaria; réplica Engram `sdd/novi-landing-editorial/archive-report`)
**Branch**: `feat/landing-pr3-story-cta-cleanup` — cadena stacked PR1 `feat/landing-pr1-foundations` (d7e668a..7c9029f) → PR2 `feat/landing-pr2-hero-gallery` (b653cc7) → PR3+P4+remediación+archive (`ca7115c..3005875`, remediación `20b4750`+`beb98ef`, sync/archive `ebe7c9a..`). **NO push, NO merge a main** — decisión de estrategia de merge pendiente del usuario.
**Verify**: PASS WITH WARNINGS — flip de FAIL tras remediation re-check independiente (commits `20b4750` + `beb98ef`); 32/32 escenarios machine-verifiable; gates verdes en ejecución fresca. Checklist de archive-readiness items 1–9: ejecutados por sdd-archive (ver Deviations & Disposition).

---

## Executive Summary

Landing editorial completa en 3 PRs stacked + acceptance pass + remediation de verify: ruta `/` estática RSC cacheable con metadata es_ES y orden Wordmark→HeroCollage→StorySteps→GalleryGrid→ClosingCta; reparación tipográfica app-wide (−Geist −DM Sans, +Instrument_Sans `--font-sans`, +Instrument_Serif `--font-instrument-serif` + alias `--font-display`, Playfair intocable como dueño único de `--font-serif`); tokens `.landing { --ivory/--ink/--muted-warm/--line }` + 6 hexes mini-palette declarados dentro del bloque, hex-confinement guard verde; crossfade puro-CSS `landing-swap`/`landing-swap-back` 7s + reduced-motion single-state; StorySteps alternado vía `md:[direction:rtl]`; GalleryGrid irregular `col-span-*` (5·2rows/4/3//3/4/5, colapso `col-span-12`); ClosingCta pill tinta → `/admin/events`; moodboard snapshot commiteado (415 líneas, `assets/moodboard-snapshot.html`) y `public/moodboard.html` eliminado con guard archive-proof; placeholder editor `"Georgia, serif"`; literal Geist colgante kept-as-is declarado en spec. 27/27 tasks, 48 tests nuevos (21 archivos / **129 passed**), gates `pnpm test`/`lint`/`tsc --noEmit`/`build` verdes, `/` prerender ○ Static. CRITICAL #1 (dead `span-*` utilities → `col-span-*`) y WARNING #1 (cascade conflict `italic not-italic`) remediados bajo TDD y re-verificados independientemente contra build output y markup prerenderizado. Archivado 2026-08-23: 3 deltas sincronizados a source of truth + move a `archive/2026-08-23-novi-landing-editorial/`.

---

## Decisions

| Decisión | Alternativas descartadas | Rationale |
|----------|--------------------------|-----------|
| **Tokens scopeados a bloque `.landing`** (no `:root`) | Re-skin global marfil (regresa visualmente invitaciones basic publicadas), route group `(marketing)` (indirección pura) | Cero bleed a invitaciones publicadas/admin; taxonomía documentada en ADR-0003 standalone ("named non-template surface scope", hermana del wrapper-injection ADR-0002); hex guard lo hace drift-proof |
| **Crossfade pure-CSS 2 capas** | Isla cliente `setInterval` N-universos (captions dinámicas) | Anima pre-hidratación, SSR-safe, reduced-motion = 1 media query; captions cycling fuera de alcance v1 |
| **Reparación de ciclo via rename** `Instrument_Sans→--font-sans` + delete L10 | Conservar L10 confiando en cascada; reusar `--font-serif` para Instrument Serif (reestiliza silenciosamente las 12 usages editoriales publicadas) | Base font resuelve Instrument Sans app-wide; ownership de font vars table-documentado en ADR-0003 |
| **Componentes hand-built** bajo `src/components/landing/` (Server Components) | Importar secciones de templates (viola registry data-only ADR-0002; acopla decoración a `InvitationConfig`) | Cero acoplamiento, cero bundle bleed; purity guard `"use client"`=0 |
| **Moodboard snapshot-then-deletion mismo slice** (PR3) | Borrar sin snapshot (archivo untracked irrecuperable), dejar el archivo servido públicamente | Artefacto de decisión preservado commiteado; guard case 5a acepta change-folder O glob archivado `*novi-landing-editorial*` — probado green post-move |
| **Remediation TDD RED-first** (verify FAIL → fixes) | Fix directo sin endurecer tests | Tests endurecidos ANTES de tocar componentes (assertions token-level + negative class-token scan), eliminando la trampa string-containment que enmascaró CRITICAL #1 |

Ajustes durante `sdd-apply`: breakpoints snapped a `md:`=768px (sin steps 860/720 en escala Tailwind — desviación aceptada, ver abajo); minis paleta extendida dentro de `.landing`; alternating layout vía `md:[direction:rtl]`; CTA label "Crear mi invitación" confirmado en apply.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `public-landing` | **Created** | Copia wholesale del delta (convención repo: capacidades nuevas aterrizan como spec completo, sin wrapper ADDED). 8 Requirements / 32 escenarios (R1 root-route landing 4 · R2 scoped tokens 4 · R3 typography repair 3 · R4 hero crossfade 4 · R5 section composition 5 · R6 zero client JS 3 · R7 moodboard snapshot/deletion 2 · R8 guard suite 7) |
| `template-editorial-calida` | **Updated** | Delta MODIFIED prose-only aplicado al Requirement "Theme Tokens Editorial-Calida": enumeración DM Sans retirada («Playfair Display + DM Sans» → «Playfair Display es la única font propia»; encabezado «+2 fonts» → «+1 font propia»), línea "(Previously: …)" actualizada narrando el cambio; MUST de Playfair intacto; los 4 escenarios preservados byte-idénticos. Resto de la spec (Section Contract 4 escenarios, Motion & Progressive 2) untouched |
| `invitation-template` | **Updated** | Delta ADDED anexado byte-idéntico: Requirement "Declared Font-Variable Lifecycle (post novi-landing-editorial)" + 4 escenarios (literal colgante kept-as-is hereda base reparada · registry data untouched boundary ADR-0002 · placeholder editor `"Georgia, serif"` · tests no asumen la var muerta). Los 9 Requirements existentes preservados |

> **Total**: 3 dominios sincronizados (1 Created + 2 Updated). Merge no destructivo: MODIFIED reemplazado por nombre (solo prose), ADDED anexado al final de Requirements, 0 requirements eliminados. Nota menor divulgada: Purpose de ambos specs actualizados siguiendo convención repo (sentence "Actualizado vía `novi-landing-editorial` (2026-08-23)" + corrección «2 fonts»→«1 font propia» en Purpose de template-editorial-calida) para no dejar la cabecera contradiciendo al requirement recién sincronizado — mismo patrón que dejó `personalizacion-step-1` en estas mismas specs.

---

## Deviations Recorded (aceptadas, según verdicts de verify)

**(a) Breakpoints snapped `md:`=768px vs diseño ≤860px (hero) / ≤720px (gallery) — DESVIACIÓN ACEPTADA Y REGISTRADA.**
La escala estándar de Tailwind no tiene pasos 860/720; el snap fue declarado en apply-progress PR2, JSDoc-eado en HeroCollage/GalleryGrid, y la checklist manual indica eyeball AT 768px. Bandas angostas (hero colapsa 92px después del intento de diseño; gallery apila 48px antes). La mitad-gallery de esta desviación estaba moot bajo CRITICAL #1 (no existía comportamiento breakpoint alguno) y ahora ES comportamiento real shipped — merece un eyeball humano en el pase visual recomendado.

**(b) Perfil de budget — INFORMATIONAL, consistente con precedente.**
PR1: 602 líneas totales (≈440 excl. artefactos SDD, ~10% sobre ≤400 — justificado por tests strict-TDD mandatorios 228 líneas + 89 de doc-review asignado). PR2: 554 (~38% over; breakdown: 202 líneas test mandadas + ~150 masa CSS/doc-header). PR3: raw 726 pero **415 líneas son el snapshot moodboard commiteado** → revisable ≈270, dentro de budget (el claim temprano "~300" reconcilia excluyendo el artefacto). P4: 77 líneas test + commits de metadata pipeline (~1470). Fuente acumulada no-test ≈588+/16−. Ningún contenido fue cortado; los overruns trazan enteramente a tests strict-TDD y artefactos declarados. Nota de carga para reviewers: enfocar las ~123 líneas fuente PR1 + componentes PR2/PR3; los tests son contratos machine-verificables.

**(c) Alternating layout de StorySteps via `md:[direction:rtl]` (+ inner `md:[direction:ltr]`) en vez de flip de orden `.alt` — MECÁNICAMENTE EQUIVALENTE (claim holds).**
`direction: rtl` revierte el orden de auto-placement columnas del grid (numeral voltea a derecha); el inner ltr restaura dirección del copy; numerales son dígitos latinos bidi-safe. Resultado visual idéntico al flip de source order, cero CSS custom. Patrón no-obvio — esta nota es su registro de diseño.

**Extras registrados**: (d) los 6 hexes mini-palette viven DENTRO del bloque `.landing` (extensión PR2 declarada; hex guard sigue pasando); (e) dos literales `rgba()` glow en `.inv-photo` (globals L272/L277) quedan fuera del bloque — rgba ≠ hex así que la letra del confinement holds, y la superficie (minis) es el área de acento sancionada; espíritu de "solo hexes aquí" suavizado, aceptado; (f) checklist visual manual queda ABIERTA como ítems accepted-open adjuntos a este archive (precedente repo: verificación visual vía lint+tsc+build; no hay jsdom/browser automation).

---

## Doc-Review Disposition (#1–#8)

| # | Fix | Estado final |
|---|-----|--------------|
| 1 | README routing tree línea page.tsx | ✅ LANDED en PR3 (8180ce7) |
| 2 | README capabilities parenthetical | ✅ **EJECUTADO EN ESTE ARCHIVE** — bullet `openspec/specs/*` ahora lista las 7 capacidades incl. `public-landing` (commit unit i) |
| 3 | README Core Decisions ADR bullets | ✅ LANDED en PR1 |
| 4 | ADR-0002 Related cross-ref → ADR-0003 | ✅ LANDED en PR1 |
| 5 | Delta prose template-editorial-calida | ✅ Escrito por sdd-spec, **sincronizado en este archive** |
| 6 | Delta ADDED invitation-template (Geist lifecycle) | ✅ Escrito por sdd-spec, **sincronizado en este archive** |
| 7 | Crear ADR-0003 | ✅ LANDED en PR1 (docs/adr/0003-scoped-token-injection-non-template-surfaces.md) |
| 8 | Hygiene batch (README L47 blocklist drift, L94 nota `strict_tdd`, staleness features/invitations/README) | ⏳ **EXPLÍCITAMENTE DEFERIDO** — pase de higiene docs futuro separado, fuera de alcance de este change |

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | 27/27 (100%) — Phase1 PR1 8/8 · Phase2 PR2 6/6 · Phase3 PR3 9/9 · Phase4 acceptance 4/4 | `tasks.md` + `apply-progress.md` |
| Verify | PASS WITH WARNINGS (flip de FAIL 2026-08-23 tras remediation re-check `20b4750`+`beb98ef`) | `verify.md` — 32/32 escenarios COMPLIANT machine-verifiable |
| Compliance | 31/32 → **32/32** post-remediation (R5 gallery scenario ❌→✅) | Spec Compliance Matrix verify.md |
| Tests | **129 passed / 129** · 21 archivos (baseline pre-change 81 + 48 nuevos en 11 archivos) | `pnpm test` re-ejecutado por verifier y por archive |
| Build | ✅ Next.js 16.3.1 Turbopack compiled; TypeScript clean; 5/5 static pages; `/` = ○ Static (RSC cacheable confirmado) | `pnpm build` |
| Type-check | ✅ `pnpm tsc --noEmit` exit 0 | — |
| Lint | ✅ `pnpm lint` exit 0, sin warnings | eslint-config-next |
| Scope discipline | `src/templates/**` diff = 0 files · `(admin)` = solo placeholder fix (1 línea) · `"use client"` executable bajo landing = 0 · js-ready ausente | `git diff main...HEAD --name-status` + guards cases 3/6/7 |
| Branches | PR1 → PR2 → PR3 stacked local; HEAD archive-time en `feat/landing-pr3-story-cta-cleanup`; sin push, sin merge | `git log --oneline` |

---

## Verification Gates (live en archive-time, no snapshot heredado)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm test` (baseline pre-archive) | ✅ 21 files / 129 passed | Estado de partida |
| `pnpm lint` / `tsc --noEmit` / `pnpm build` (baseline) | ✅ exit 0 ×3 · `/` ○ Static | — |
| Gates post commit-unit specs+README | ✅ 129/129 · lint 0 · tsc 0 · build ✓ 395ms | Tras crear/sincronizar specs |
| `pnpm test` POST-MOVE (moodboard guard archive-aware) | ✅ 129/129 | Case 5a resuelve snapshot via glob `openspec/changes/archive/*novi-landing-editorial*/` — **glob funcionó sin edición**; no hizo falta fix de path |
| Coherence design | ✅ | D1–D5 seguidos con las 3 desviaciones registradas arriba |

---

## Warnings & Risks (heredados de verify, no bloquean archive)

**WARNING 1 — Checklist visual manual ABIERTA** (apply-progress §Phase 4): crossfade timing pre-hidratación, reduced-motion OS-level, scroll sin JS, pixel-check admin + invitación publicada por renderer, spot-check live-server 404 `/moodboard.html`, y **eyeball del gallery breakpoint ahora-funcional a 768px**. Realidad de tooling: sin jsdom/browser automation; precedent repo = rides as ACCEPTED WARNINGS. Recomendación fuerte: correr `pnpm dev` + checklist humana antes/después del merge (lista completa e intacta en `apply-progress.md` archivado).

**WARNING 2 — Perfil budget** por slice (ver Deviation b) — informativo.

**SUGGESTION — rgba() glow literals** fuera del bloque `.landing` (ver Deviation e).

**Riesgo merge**: rama stacked NO mergeada a main al momento del archive — el estado main aún tiene el redirect en `/`. La decisión de estrategia de merge (single squash vs merge por slices) es el siguiente paso del usuario; rollback por slice permanece disponible (revert reverse-order PR3→PR1).

**Regla `rules.archive`** («Advertir antes de mergear deltas destructivos»): NO aplica destructivo — 1 Created copia directa, 1 MODIFIED prose-only por nombre, 1 ADDED anexado; 0 requirements eliminados; todos los demás requisitos de ambas specs existentes preservados byte-a-byte.

---

## Archive Contents

Movido `openspec/changes/novi-landing-editorial/` → `openspec/changes/archive/2026-08-23-novi-landing-editorial/` (prefijo ISO, convención de archives previos):

- `proposal.md` ✅ — intent, declared visible changes (base-font repair, Inicio→landing, lang es), scope in/out, capabilities (new: public-landing), approach, risks 6, rollback
- `exploration.md` ✅ — estado pre-change, bleed analysis §C, approaches
- `doc-review-report.md` ✅ — 8 approved fixes con owners; verdict standalone ADR-0003
- `specs/` ✅ — 3 deltas intactos (public-landing NEW completo, template-editorial-calida MODIFIED prose, invitation-template ADDED declaration) — también sincronizados a `openspec/specs/*/spec.md`
- `design.md` ✅ — D1–D5, contract suite cases 1–7, ADR-0003 outline, slicing PR1–PR3
- `tasks.md` ✅ — 27/27 `[x]` con doc-review disposition por slice
- `apply-progress.md` ✅ — evidencia TDD por fase, deviations, MANUAL VISUAL CHECKLIST (abierta), remediation section con lección aprendida
- `verify.md` ✅ — reporte PR1 histórico + full-cycle FAIL→PASS WITH WARNINGS con remediation re-check item-by-item (incluido en el move con su contenido dirty-final)
- `assets/moodboard-snapshot.html` ✅ — **viaja con el move** (snapshot 415 líneas del artefacto de decisión; consumido por contract guard case 5a vía glob archive-proof)
- `archive.md` ✅ — este reporte

Hermano pointer (convención de archives previos): `openspec/changes/archive/novi-landing-editorial.md` = copia idéntica de este reporte.

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — `public-landing` creado wholesale (diff byte-idéntico vs delta); `template-editorial-calida` requirement reemplazado byte-idéntico al delta (escenarios intactos); `invitation-template` ADDED anexado byte-idéntico
- [x] Change folder movido a archive con prefijo ISO — `openspec/changes/` ya no contiene el change activo (solo `archive/`)
- [x] Archive contiene todos los artefactos incl. assets/moodboard-snapshot.html
- [x] `pnpm test` verde post-move (moodboard-absence guard archive-aware) — 129/129, sin necesidad de editar el glob
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/public-landing/spec.md` — **Created** (8 Requirements / 32 escenarios; superficie `/` completa: routing, tokens `.landing`, fonts, hero crossfade, composición, pureza server-only, moodboard retirement, guard suite)
- `openspec/specs/template-editorial-calida/spec.md` — Updated (Requirement Theme Tokens: «+1 font propia», Playfair única font, DM Sans retirado con narrativa Previously; Playfair MUST y 4 escenarios intactos)
- `openspec/specs/invitation-template/spec.md` — Updated (ADDED Declared Font-Variable Lifecycle: `--font-geist-sans` inexistente-by-design, literal registry kept-as-is, placeholder Georgia serif, tests no asumen la var)
- `event-management`, `invitation-editor`, `public-invitation`, `shared-primitives` — Untouched (no intersectaban; verificado por doc-review §3)

Próximos changes deben leer estos specs como baseline; modificarlos requiere nuevo delta spec (no editar directo). README Documentation section lista las 7 capacidades (fix #2).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 32/32 escenarios machine-verifiable, 27/27 tasks, gates verdes (test 129/129 · lint 0 · tsc 0 · build `/` ○ Static). Warnings restantes = set aceptado permanente (checklist visual manual abierta, perfil budget, rgba spirit-note) — ninguno bloqueante.

**Next (post-archive)**:
1. **Decisión de merge strategy** para `feat/landing-pr3-story-cta-cleanup` → `main`: single squash del stack completo vs merge preserving slices (PR1/PR2/PR3 revertibles individualmente). Sin push hasta decidir.
2. **Pase visual manual** (checklist archivada en apply-progress §MANUAL VISUAL CHECKLIST) — idealmente pre-merge; mínimo obligatorio post-merge: gallery a 768px (ahora funcional post-fix), hero crossfade, reduced-motion, admin + una invitación publicada por renderer.
3. **Doc-review #8** como pase de higiene futuro (README L47/L94, features/invitations/README).
4. Pregunta abierta para el usuario: ¿abrir GitHub issues para los follow-ups (higiene #8, pase visual) o quedan tracked solo en openspec?

No se implementó código adicional en esta fase (solo sync de specs + README fix #2 + move a archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (0 requirements eliminados; MODIFIED prose-only por nombre; ADDED anexado).*
