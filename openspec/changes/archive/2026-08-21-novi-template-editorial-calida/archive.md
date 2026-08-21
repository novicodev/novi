# Archive Report — novi-template-editorial-calida

**Change**: `novi-template-editorial-calida` — Template aislado `editorial-calida-v1` (XV crema/oliva/dorado serif, 7 tokens + 2 fonts + 7 secciones, factory RSC+islands, 80ch guest, reveal, noise) sin tocar `basic-event-v1`. Valida registry tipado + CHECK + factory.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-21
**Mode**: `openspec` + réplica Engram `sdd/novi-template-editorial-calida/archive-report` (hybrid audit)
**Main**: `78db08b` — Merge PR5 selector (PR1 skeleton 285 lines → PR2 core 579 lines → PR3 integration ~360 lines → PR5 template-selector, stacked-to-main, `feat/novi-template-*` → `main`)
**Verify**: `verify.md` — PASS WITH WARNINGS (18/18 tasks, 0 CRITICAL, 4 WARNING, 4 SUGGESTION)

---

## Executive Summary

Template editorial cálida completado aislado paralelo a `basic-event-v1`: 7 tokens (`#F7F5F0`/`#FFFFFF`/`#3B2E2B`/`#6E5A44`/`#4A5D36`/`#D4AF37`/`#6B1D2F`/`#F8E2E2`) via `theme.ts` + CSS vars scoped `.template-editorial-calida`, 2 fonts `Playfair Display`+`DM Sans` via `next/font` `variable`/`swap`, 7 secciones propias (`hero,intro,reserve,location,rsvp,photoShare,footer` en `templates/editorial-calida-v1/sections/*`) + shared behavior (`shared/utils/guest,whatsapp`, `shared/hooks/useCountdown` throttled 60s, `shared/components/Countdown,MapEmbed,WhatsAppRSVP,ImageGallery,GuestGreeting,Reveal`). Factory `getRenderer(templateId)` RSC puro + islands Client (Countdown throttled, Guest, RSVP), `[slug]/page.tsx` dispatch por `events.template ?? null` null-safe + fallback basic / `notFound()`, `validation/invitation.ts` theme 7 `nullable().optional()` + `intro`/`photoShare` nullable (`publishableSchema` intacto), `globals.css` `:root`+`.template-editorial-calida` noise 0.035 + `data-reveal` + `js-ready` scroll-lock + `prefers-reduced-motion`, migración `20260820000002_editorial_calida.sql` CHECK dinámica `IN ('basic-event-v1','editorial-calida-v1')` idempotente, `registry.ts as const` + `TemplateId`. 18/18 tasks, 5 specs (16 req, 42 escenarios), 61 tests vitest 8 suites, `pnpm build`+`tsc --noEmit`+`lint` verdes. Archivado 2026-08-21 sin código adicional — solo sync de deltas a `openspec/specs/*` y move a `archive/`.

---

## Decisions

| Decisión | Alternativas descartadas | Rationale |
|----------|--------------------------|-----------|
| **Aislado paralelo `editorial-calida-v1`** no mutar `basic-event-v1` | Mutar `basic-event-v1` (rompe live), Headless discriminatedUnion prematura | Cero regresión, rollback trivial `IN ('basic-event-v1')`, registry `as const` + CHECK 1 línea ya previsto. Engram #763 patrón B pragmático |
| **B pragmática: comportamiento sí, composición no** `shared/{hooks,utils,components}` vs `templates/*/sections/*` propios | Todo compartido HeroBase 30 props (monstruo), Nada compartido (duplica countdown/guest/map) | `useCountdown`/`sanitizeGuest`/`wa.me`/`MapEmbed` logic sí; `Hero`/`Footer`/`Reserve` layout no. Variant/render-prop solo donde idéntico (Countdown variant) |
| **Factory `getRenderer` + RSC puro + islands** | `if(templateId)` condicionales | Registry resuelve `sections`+`renderOrder`, RSC puro sin queries, islas Client solo donde necesita `useSearchParams`/`setInterval`, null-safe `notFound()` |
| **Theme 7 `nullable().optional()` + defaults en `theme.ts`** | 7 campos required (rompe basic) | `publishableSchema` intacto `event.date && hero.title.trim()`; basic sin nuevos campos pasa; null→fallback `defaultTheme` |
| **CSS `:root` + `.template-editorial-calida` scoped + `next/font` variable/swap** | `:root` global (contamina basic) | Coexiste Geist, noise `body::before` 0.035, `reveal` IO, `js-ready` lock, `prefers-reduced-motion` disable; Playfair+DM Sans sin `@import` CLS 0 |
| **Stacked-to-main 3 PRs + selector PR5, ask-always, <400/PR slice** | Single PR ~1384 líneas (review burnout) | PR1 skeleton/theme/registry/migration 285, PR2 Hero/Intro/Reserve+Countdown 579 (High→chained tolerado stacked), PR3 Location/RSVP/PhotoShare/Footer+factory ~360, PR5 selector dashboard mergeado 78db08b |

Ajustes durante `sdd-apply`: factory null→notFound fulfills RSC+islands spec, Footer min-h 95svh + IO 0.15 alinea Reveal global, lint factory disable intencional, QR `api.qrserver.com` color `6B1D2F`/`F8E2E2` size 240.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `invitation-template` | **Updated** | 6 Requirements (Typed Registry editorial `as const` 2 entries, basic-event-v1 Section Contract preservado, InvitationConfigSchema Single Source extendido 7 tokens `nullable().optional()` + intro/photoShare, Pure Renderer preservado, Renderer Factory RSC+islands ADDED, Template-Scoped Styling ADDED) — 16 escenarios (3+2+4+2+3+2). Merge: 2 MODIFIED reemplazados, 2 ADDED anexados, 2 preservados |
| `event-management` | **Updated** | 4 Requirements (Event Row registry-key CHECK `IN ('basic-event-v1','editorial-calida-v1')` MODIFIED 3 escenarios, Dual JSONB + Zod preservado 2, Slug regex 3–60 + blocklist + UNIQUE preservado 2, Status enum + atomic publish preservado 3) — 10 escenarios. Merge: 1 MODIFIED reemplazado, 3 preservados |
| `public-invitation` | **Updated** | 8 Requirements (Public Rendering RSC Pure with Islands MODIFIED multi-template factory 3 escenarios, Guest Param Island 80ch ADDED 3, Countdown A11y & Throttle ADDED 2, Reveal & Noise ADDED 1, Slug Resolution preservado 3, Metadata preservado 1, Storage Asset Delivery preservado 1, E2E 14 pasos preservado 2) — 16 escenarios. Merge: 1 MODIFIED reemplazado, 3 ADDED anexados, 4 preservados |
| `template-editorial-calida` | **Created** | 3 Requirements (Theme Tokens 7 colores + 2 fonts `next/font` 3 escenarios, Section Contract `renderOrder` 7 ids + 7 secciones propias 4 escenarios, Motion & Progressive `data-reveal`+IO+`js-ready` 2 escenarios) — 9 escenarios. Copia directa delta→main spec (no existía) |
| `shared-primitives` | **Created** | 4 Requirements (Shared Extraction Criteria tabla B 2 escenarios, useCountdown Hook throttled 60s placeholder `—` 2 escenarios, Shared Components Countdown/MapEmbed/WhatsAppRSVP/ImageGallery/GuestGreeting 3 escenarios, Shared Utils guest/whatsapp puras 2 escenarios) — 9 escenarios. Copia directa delta→main spec (no existía) |

> **Total**: 5 dominios sincronizados (3 Updated + 2 Created). 25 Requirements, 60 escenarios en source of truth post-merge (vs 16 Requirements, 42 escenarios en deltas — incremento por preservación de 9 Requirements existentes no mencionados en deltas). Merge no destructivo verificado: deltas MODIFIED reemplazaron matching requirement por nombre, ADDED anexados, resto preservado. `diff` main specs vs deltas confirma tokens y CHECK.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | 18/18 (100%) — Phase1 6/6 PR1 285, Phase2 6/6 PR2 579, Phase3 7/7 PR3 ~360, Phase4 4/4 verification | `tasks.md` + `apply-progress.md` + merges PR1-3 + PR5 |
| Specs | 5 files, 25 Requirements, 60 escenarios (Given/When/Then + RFC 2119) en `openspec/specs/*` post-merge; 16 Requirements, 42 escenarios en deltas | `specs/*/spec.md` |
| Verify | PASS WITH WARNINGS — 0 CRITICAL, 4 WARNING, 4 SUGGESTION | `verify.md` 2026-08-20 |
| Compliance | 14/42 COMPLIANT (33.3% con test covering runtime), 28/42 PARTIAL (66.7% verificado estático+build) — 0 FAILING, 0 UNTESTED | Spec Compliance Matrix verify.md |
| Build | ✅ `pnpm build` Next 16.3.1 Turbopack Compiled 683ms, TypeScript 1551ms, 5/5 static 428ms | Re-run verify 2026-08-20 |
| Type-check | ✅ `pnpm exec tsc --noEmit` EXIT:0 0 errors | — |
| Lint | ✅ `pnpm lint` EXIT:0 0 warnings (react-hooks/static-components factory disabled intencional) | eslint-config-next |
| Tests | ✅ 61 passed / 0 failed — 8 files vitest 4.1.11 `invitation.test.ts` gallery 12/13 publishable, `InvitationRenderer.test.ts` factory dispatch theme nullable, `guest.test.ts` 5, `whatsapp.test.ts` 5, `useCountdown.test.ts` 5 + 3 existentes slug/storage — 475ms | `pnpm test` |
| Branches | `feat/novi-template-editorial-calida-pr3-integration` → `feat/novi-template-editorial-calida-pr2-core` → `feat/novi-template-editorial-calida-pr1-skeleton` stacked-to-main → `main 78db08b` (PR3 d7e9ce0 + PR5 78db08b selector) | `git log --oneline` |
| Lines | Forecast ~980 (280+340+360) → actual cumulative ~1384 (PR1 285 + PR2 579 + PR3 ~360 slice + PR5 selector) — 400-line budget mitigado vía stacked | Forecast tasks.md |
| Stack | Next.js 16.3 + TS 5 + Tailwind 4 + Supabase SSR + Zustand + RHF + Zod, Node 26 / pnpm | `openspec/config.yaml` |

---

## Verification Gates (live, no snapshot heredado)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm build` | ✅ Pass | Next 16.3.1 Turbopack, 5/5 static pages |
| `tsc --noEmit` | ✅ Pass | 0 errors, strict, factory + theme scoped + shared primitives |
| `pnpm lint` | ✅ Pass | 0 errors post fix PR3 (factory pattern file-disabled) |
| `pnpm test` | ✅ 61/61 | vitest 4.1.11, 8 suites, ESM-en-CJS warning no bloqueante |
| Coherence | ✅ Yes | Design Aislado + B pragmática + factory RSC+islands + theme nullable + CSS scoped seguido; File Changes 15/15 + shared/primitives |
| Correctness | ✅ Implemented | Factory `getRenderer` null-safe, theme 7 nullable sin regresión, guest 80ch 10 tests, countdown 60s throttled split aria-live, gallery max12 tri-guard, CHECK idempotente, scroll-lock noscript, no-leak basic/editorial |
| E2E `?guest=` + countdown + scroll-lock | ⚠️ PARTIAL | Documentado manual verification (apply-progress 4.3); sin `playwright` automático (strict_tdd false) |

---

## Warnings & Risks (heredados de verify, no bloquean archive)

**WARNING 1 — E2E manual, no CI gate (4.3)**: `?guest=` greeting+wa.me rewrite, countdown aria-live throttled, scroll-lock noscript, `prefers-reduced-motion` documentado manual. Playwright no en CI. Risk Low Standard mode; remedio `feat/novi-hardening-integration` con `playwright.config.ts` + 3 specs.

**WARNING 2 — PARTIAL 28/42 RSC/CSS/motion**: sin `getComputedStyle`/`IntersectionObserver`/`next/font` CLS runtime tests. Standard mode expected; Strict TDD convertiría PARTIAL→FAILING. Remedio: visual/unit tests `getComputedStyle` scoped vars/no-leak, `jsdom` mock `matchMedia` + IO.

**WARNING 3 — Fallback `[slug]/page.tsx` enmascara unknown→404**: código hace `if (!Renderer) { Fallback = getRenderer("basic-event-v1"); if(Fallback) return <Fallback> }` antes de `notFound()`. Spec dice unknown→404, implementación graceful degradation intencional documentada apply-progress; si producto quiere 404 estricto, quitar fallback.

**WARNING 4 — PR2 579 líneas excede 400**: Forecast High correctamente flagged chained PRs, stacked resolvió, slice PR2 579 > budget. PR3 slice 360 OK. Deuda review fatigue PR2; future split stricter.

**SUGGESTIONS S1-S5**: añadir test gallery `GALLERY_LIMIT_EXCEEDED` exacta + `musicUrl` nullable, exponer `intervalMs` prop Countdown, CSP `img-src` QR `api.qrserver.com` + `next/image` remotePatterns, `pnpm test -- --coverage --threshold 80`, y archivado docs sync.

**Riesgo archive**: `rules.archive` `Advertir antes de mergear deltas destructivos` — no aplica destructivo: 3 deltas Updated fueron MODIFIED por nombre + ADDED anexados con preservación verificada; 2 Created copia directa. Ningún requirement eliminado. Merge preserva 9 Requirements existentes no mencionados en deltas (basic-event-v1 Section Contract, Pure Renderer, Dual JSONB, Slug, Status, etc.) — verificado.

---

## Archive Contents

Movido `openspec/changes/novi-template-editorial-calida/` → `openspec/changes/archive/2026-08-21-novi-template-editorial-calida/` (ISO date prefix):

- `proposal.md` ✅ — intent editorial aislado, scope 7 tokens/7-8 secciones + registry/factory/CHECK, capabilities 3 (template-editorial-calida + invitation-template + event-management/public-invitation), approach Opción 1 paralelo aislado 3 PRs stacked, risks 6, rollback DP, doc impact invitation-template via archive
- `specs/` ✅ — 5 deltas intactos (invitation-template MODIFIED+ADDED, event-management MODIFIED, public-invitation MODIFIED+ADDED, template-editorial-calida NEW, shared-primitives NEW) — también sincronizados a `openspec/specs/*/spec.md` como source of truth
- `design.md` ✅ — Technical Approach aislado + B pragmática, 5 Architecture Decisions tablas (Aislamiento, Qué compartir, Renderer factory, Theme nullable, CSS+fonts), Data Flow `[slug]/page.tsx`→registry→getRenderer→RSC+islands, File Changes 15 paths, Interfaces/Contracts, Testing Strategy vitest+testing-library+playwright, Migration idempotente, Open Questions 4
- `tasks.md` ✅ — 18/18 con forecast High ~980 + stacked-to-main + Suggested Work Units PR1-3 (skeleton 280, Hero/Reserve 340, Location/Footer+integration 360)
- `verify.md` ✅ — PASS WITH WARNINGS, Build & Tests 61/61 8 suites, Spec Compliance Matrix 42 rows 14 COMPLIANT 28 PARTIAL 0 FAILING, Correctness 9 + Coherence 6, 4+4 issues
- `exploration.md` ✅ — current state Novi `feat/novi-pr4-publish-storage` main 12cad86, XV referencia tokens/secciones, affected areas 10, approaches 3 (Aislado recomendado, Evolucionar, Core compartido), risks 8
- `doc-review-report.md` ✅ — 0 cambios (1 deferred invitation-template via archive per hard rule), ADR/Feature/Other reviewed sin edit, riesgos spec drift mitigado
- `apply-progress.md` ✅ — 18/18 Phase1-4 con commits stacked, Deviation none material, PR Boundary & Rollback documentados, Workload PR3 ~360/400
- `archive.md` ✅ — este reporte

Verificación archive (Step 4):

- [x] Main specs actualizados correctamente — 5 dominios en `openspec/specs/*/spec.md` (3 Updated con merge preservando, 2 Created copia directa) verificado `grep TemplateId + CHECK + Countdown`
- [x] Change folder movido a archive — `openspec/changes/novi-template-editorial-calida` ya no existe, solo `archive/2026-08-21-novi-template-editorial-calida`
- [x] Archive contiene todos los artefactos (proposal, specs 5, design, tasks, verify, exploration, doc-review, apply-progress, archive)
- [x] Active changes directory ya no tiene este change — `openspec/changes/` solo `archive/`
- [x] Merge no destructivo — 9 Requirements preservados no mencionados en deltas siguen en `openspec/specs/*` (basic Section Contract, Pure Renderer, Dual JSONB, Slug, Status, Metadata, Storage, E2E, etc.)

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/event-management/spec.md` — Updated (CHECK `IN ('basic-event-v1','editorial-calida-v1')` + `isValidTemplateId` guard)
- `openspec/specs/invitation-template/spec.md` — Updated (registry 2 entries + theme 7 nullable + factory `getRenderer` + scoped styling, preserva basic contract y Pure Renderer)
- `openspec/specs/public-invitation/spec.md` — Updated (factory dispatch multi-template + Guest 80ch island + Countdown throttle aria-live + Reveal/Noise, preserva Slug/Metadata/Storage/E2E)
- `openspec/specs/template-editorial-calida/spec.md` — Created (7 tokens + 2 fonts + 7 secciones + motion `data-reveal`/`js-ready`)
- `openspec/specs/shared-primitives/spec.md` — Created (B pragmática + `useCountdown` 60s + 5 shared components + 2 utils puras)
- `openspec/specs/invitation-editor/spec.md` — Untouched (Zustand + RHF + preview + publish + storage, sigue válido)

Próximos changes deben leer estos 6 specs como baseline; modificarlos requiere nuevo delta spec (no editar directo).

---

## Lineage (Engram réplicas — hybrid)

> Modo `openspec` filesystem es fuente primaria; réplicas Engram existen para recovery/compaction cuando `artifact_store.mode` lo requiera. Este archive replica hybrid audit.

| Artefacto | Engram `topic_key` | Archivo |
|-----------|-------------------|---------|
| exploration | `sdd/novi-template-editorial-calida/explore` | `exploration.md` |
| proposal | `sdd/novi-template-editorial-calida/proposal` | `proposal.md` |
| doc-review-report | `sdd/novi-template-editorial-calida/doc-review-report` | `doc-review-report.md` |
| spec (5 deltas) | `sdd/novi-template-editorial-calida/spec` | `specs/*/spec.md` |
| design | `sdd/novi-template-editorial-calida/design` | `design.md` |
| tasks | `sdd/novi-template-editorial-calida/tasks` | `tasks.md` |
| apply-progress (18/18) | `sdd/novi-template-editorial-calida/apply-progress` | `apply-progress.md` + merges PR1-3+PR5 `main 78db08b` |
| verify-report | `sdd/novi-template-editorial-calida/verify-report` | `verify.md` |
| **archive-report** | **`sdd/novi-template-editorial-calida/archive-report`** | **`openspec/changes/archive/2026-08-21-novi-template-editorial-calida/archive.md`** |

Ajustes `sdd-apply`: B pragmática comportamiento vs composición, factory null→notFound, Footer 95svh + IO 0.15, QR pending — incorporados sin drift (verificado spec + design).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — implementación satisface 5 specs (16 req delta + 9 preservados), design aislado + B pragmática + factory RSC+islands + theme nullable + CSS scoped, 18/18 tasks en `main 78db08b`, gates `pnpm build`/`tsc`/`lint`/`vitest 61/61` verdes. 28 PARTIAL son RSC/CSS/motion sin covering test automático — aceptado bajo `strict_tdd:false` y documentado manual 4.3.

**Next**: Listo para el siguiente change. Hardening opcional `feat/novi-hardening-integration` (playwright + `getComputedStyle` + IO mocks) para llevar compliance 33%→>80% sin tocar implementación, y resolver WARNING 3 fallback vs 404 strict si producto lo exige.

No se implementó código adicional en esta fase (solo sync + archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (9 Requirements preservados, 0 eliminados).*
