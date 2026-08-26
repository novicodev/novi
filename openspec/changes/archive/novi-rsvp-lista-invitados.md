# Archive Report — novi-rsvp-lista-invitados

**Change**: `novi-rsvp-lista-invitados` — Lista de invitados RSVP MVP Flujo B (manual, sin formulario): tabla `guests` con token url-safe por invitado, RPC anónimo read-only `get_guest_rsvp(p_token)` como contrato novi⇄Astro, núcleo TS puro framework-agnóstico (`src/lib/guest-rsvp/`), admin de invitados (mint masivo multi-separador, lista+conteos, copy link personalizado, toggle manual de status), columna `cupos`, saludo por tratamiento (`treatment`), Edge Function `guest-admin` para la página organizadora Astro, y carve-out `?invitacion=` en `/[slug]`.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-26
**Mode**: `openspec` (filesystem fuente primaria; réplica Engram `sdd/novi-rsvp-lista-invitados/archive-report`)
**Branch**: cadena de 4 PRs **#30–#33** mergeada a `main` hoy (2026-08-26), desde `feat/guest-rsvp-admin` @ `7ceb35a`; backend compartido desplegado a producción (tabla guests slug+cupos, RPC anon-only, Edge Function guest-admin en el proyecto vinculado; acción `update_guest` desplegada — obs. #963 + confirmación del orquestador).
**Verify**: PASS WITH WARNINGS (reporte trackeado) — 44/44 tasks incluidos los 4 amendments; gates verdes en la corrida registrada (292 unit / 31 integración / 15 e2e / lint 0 errores / tsc limpio).

---

## Executive Summary

RSVP rastreable SIN formulario: el host registra manualmente el estado de cada invitado y un link personalizado `/<slug>?invitacion=<token>` identifica al invitado server-side para inyectar nombre (+tratamiento) en `GuestGreeting` y en el prefill WhatsApp; sin token/inválido ⇒ render idéntico al actual. El canal de confirmación sigue siendo WhatsApp hacia el organizador.

Estado FINAL tras los **4 amendments** (el spec archivado ya refleja este estado): **Amendment 1** desacopla guests del FK `events` — keyed por `slug` (migraciones `20260825000003/4`: backfill slug, drop FK/columna event_id, RPC retorna `(guest_name, slug)` sin join NI filtro published — la publicación es decisión del caller: gate `status='published'` del page en novi, reglas propias en Astro); huérfanos aceptados al borrar evento. **Amendment 2** añade columna `cupos` (1–999, default 1) y la Edge Function Deno self-contained `guest-admin` (auth header `x-admin-secret`, service role intencional, acciones `list/mint/set_status`, CORS, README). **Amendment 3** fija separadores amigables de mint con prioridad `;` → `|` → tab → `,`-solo-si-sigue-entero (protege "Apellido, Nombre"; `, N` fuera de rango reporta "Cupos inválido"), lógica idéntica espejada en el parser del edge function. **Amendment 4** añade `treatment` nullable (`a|d|fam|grupo`) al modelo, al RPC `(guest_name, slug, treatment)` y como tercer segmento opcional del mint; NULL ⇒ el frontend infiere (FLIA/FAMILIA → familia). El guard CHAR-002 se mantiene: `REVOKE SELECT ON guests FROM anon` explícito + pin permanente anon select→42501.

Archivado 2026-08-26: delta `public-invitation` mergeado (carve-out `?invitacion=` acotado) + dominio nuevo `guest-rsvp` creado wholesale (7 requirements) + move a archive.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `public-invitation` | **Updated (delta merge)** | Requirement MODIFIED **"Guest Param Island (80ch)"** reemplazado in-place: conserva `?guest=` 80ch como isla reactiva intacta y añade el carve-out explícito — el RSC MAY leer SOLO `searchParams.invitacion` para resolver token→identidad server-side (núcleo guest-rsvp vía llamada server-side, NUNCA el RPC anon desde el cliente); escenarios nuevos "Valid invitation token injects identity server-side" e "Invalid or absent token degrades identically" (nunca `notFound()` ni leak de borrador). Anotación "(Previously…)" preservada. |
| `guest-rsvp` | **Created (wholesale)** | Dominio NUEVO sin spec main previa → delta copiado íntegro a `openspec/specs/guest-rsvp/spec.md`: 7 requirements (Guests Data Model con slug/cupos/treatment y huérfanos; RLS Table-Level Security con revoke explícito + policy admin; Read-Only anon RPC get_guest_rsvp `(guest_name, slug, treatment)` sin join ni filtro published; Pure Framework-Agnostic Core con separadores priorizados; Admin Guest Management Surface slug-derived; guest-admin Edge Function; Documentation README+ADR-0005). |

> **Total**: 2 dominios sincronizados (1 delta merge, 1 dominio nuevo). Merge NO destructivo: 0 requirements eliminados; los otros 7 requirements de `public-invitation` quedan untouched. Verificación estructural post-merge: public-invitation 8 requirements, guest-rsvp 7.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | 44/44 (100%) — Slices A–D (16 base) + Amendment 1 slug-model (8) + Amendment 2 cupos+edge (8) + Amendment 3 separadores (4) + Amendment 4 treatment (9); 0 abiertos (conteo grep) | `tasks.md` |
| Verify | PASS WITH WARNINGS (reporte trackeado; ver nota CRITICAL superseded abajo) | `verify-report.md` |
| Tests (corrida registrada por verify) | ✅ **292 unit** (48 files) · ✅ **31 integración** (5 suites, stack local loopback 55321, guard pasado) · ✅ **15 e2e** (Playwright prod-build :3100) | verify §Build & Tests Execution |
| Lint / Type-check | ✅ 0 errores / ⚠️ 2 warnings (1 en archivo del change `rls-matrix.test.ts:259` `updErr` sin usar; 1 pre-existente) · ✅ tsc exit 0 | verify |
| Migraciones | 8 forward aplicadas: 20260825000001–00007 + backfill/drops del amendment slug-model | tasks.md A1/A2/A5–A9 |
| Despliegue producción | Backend compartido verificado: tabla guests (slug+cupos), RPC get_guest_rsvp anon-only, Edge Function guest-admin (401/400/404/200 smoke) en proyecto vinculado; acción `update_guest` desplegada | obs. Engram #963 + orquestador |

---

## Verification Gates (según verify-report trackeado)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm test` (hermético) | ✅ 292/292 (48 files) | incluye units del núcleo puro (token entropía/unicidad, bulk-parse errores por fila, schemas, build-link) |
| `pnpm test:integration` (stack local) | ✅ 31/31 (5 suites) | matrix guests: anon select→42501 pinneado, RPC happy/deny, admin CRUD+toggle; guard loopback respetado |
| `pnpm test:e2e` (:3100 prod-build) | ✅ 15/15 | 6 token-tests nuevos + 3 admin-guests nuevos + suites previas sin regresiones |
| `pnpm lint` / `pnpm exec tsc --noEmit` | ✅ / ✅ | warnings listados arriba |
| Strict-TDD | 5/6 checks | apply-progress.md ausente → fallback pre-autorizado por orquestador (marcas de tasks + git history); sustancia verificada (15/15 artefactos de test existen y pasan) |

---

## Warnings & Risks

**NOTA DE RESOLUCIÓN — CRITICAL del verify-report SUPERSEDADO**: el único CRITICAL del verify ("Cascade delete UNTESTED", escenario FK `ON DELETE CASCADE` sin test runtime) quedó **superseded por el Amendment 1**: el FK fue eliminado por completo (modelo slug-keyed) y el escenario fue reemplazado en el spec final por "Event deletion leaves guest orphans" (huérfanos aceptados, cubierto por la matriz integración orphan-survival). La materia del CRITICAL ya no existe en el estado final; el orquestador ordenó archivar con el reporte trackeado. Queda registrado aquí como audit trail.

**WARNING 1 — apply-progress.md ausente**: el change no persistió la tabla "TDD Cycle Evidence"; fallback pre-autorizado (marcas tasks.md + historia git) aplicado por verify. Los 44 checkboxes están marcados y los artefactos de test existen en disco.

**WARNING 2 — verify-report anterior a los amendments**: el reporte describe el estado pre-amendment (FK cascade, filtro published en RPC, retorno `(guest_name, event_id, event_slug)`). Los escenarios que cita como UNTESTED/PARTIAL fueron reemplazados por el spec final; las cifras de gates son de esa corrida registrada. El estado final (slug/cupos/treatment/separadores/edge function) está cubierto por las tareas `[x]` de los amendments y el despliegue verificado (#963).

**WARNING 3 — Duplicación cosmética preservada**: el delta `guest-rsvp` contiene los escenarios "Token entropy uniqueness" y "Build RSVP link" duplicados (§Pure Framework-Agnostic Core). Copiado wholesale VERBATIM per skill (audit trail no se edita); sin efecto semántico.

**Regla `rules.archive`** («Advertir antes de mergear deltas destructivos»): NO aplica destructivo — 0 requirements eliminados en cualquier dominio (1 replacement 1:1 declarado + 1 dominio nuevo).

---

## Archive Contents

Movido `openspec/changes/novi-rsvp-lista-invitados/` → `openspec/changes/archive/2026-08-26-novi-rsvp-lista-invitados/` (prefijo ISO, convención de archives previos):

- `proposal.md` ✅ — v3 Flujo B sin formulario, capabilities new/modified, riesgos, rollback down-migrations
- `exploration.md` ✅ — pivot v2→v3 (drop formulario, componente desacoplado)
- `doc-review-report.md` ✅ — drift de path corregido (`features/invitations/`), recomendación ADR-0005, evidencia wording del requisito vigente
- `specs/public-invitation/spec.md` ✅ — delta carve-out `?invitacion=` — también mergeado a `openspec/specs/public-invitation/spec.md`
- `specs/guest-rsvp/spec.md` ✅ — dominio nuevo (estado final post-amendments) — también copiado wholesale a `openspec/specs/guest-rsvp/spec.md`
- `design.md` ✅ — decisiones D1–D6 (RPC read-only, transporte token, núcleo inyectado, enum status, migraciones separadas, toggle=server action)
- `tasks.md` ✅ — 44/44 `[x]` (16 base + 28 de los 4 amendments)
- `verify-report.md` ✅ — PASS WITH WARNINGS trackeado (ver notas de resolución arriba)
- `archive.md` ✅ — este reporte

Hermano pointer (convención de archives previos): `openspec/changes/archive/novi-rsvp-lista-invitados.md` = copia idéntica de este reporte.

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — delta public-invitation mergeado + dominio nuevo guest-rsvp creado
- [x] Change folder movido a archive con prefijo ISO — `openspec/changes/` ya no contiene changes activos
- [x] Archive contiene todos los artefactos (proposal, exploration, doc-review, specs ×2, design, tasks, verify-report, archive.md) — NOTA: sin apply-progress.md (ausencia pre-existente, documentada en WARNING 1)
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio

Réplica Engram (mode openspec, mirror): `sdd/novi-rsvp-lista-invitados/archive-report` = #981 (obs-26a4635ff5590296). Observaciones fuente relevantes: proposal v3 #964 · tasks #966 · backend desplegado+smoke #963 (spec/design/verify de este change viven como archivos openspec; no dejaron observaciones nominadas `sdd/{change}/{artifact}`).

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/public-invitation/spec.md` — **Updated** ("Guest Param Island (80ch)" con carve-out `?invitacion=` acotado y degradación elegante)
- `openspec/specs/guest-rsvp/spec.md` — **Created** (capability nueva completa, 7 requirements, estado final post-amendments)

Próximos changes deben leer estas specs como baseline; modificarlas requiere nuevo delta spec (no editar directo).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` (trackeado) — 44/44 tasks, cadena #30–#33 mergeada a main, backend desplegado, guard CHAR-002 pinneado permanentemente. CRITICAL del verify superseded por Amendment 1 (registrado arriba).

**Next (post-archive)**:
1. Packaging/publishing del núcleo TS puro para el consumo Astro (costura ya documentada en ADR-0005; decisión lado Astro).
2. Considerar test directo de rechazo CHECK del token corto a nivel tabla si se desea cerrar el PARTIAL heredado del verify.
3. Lint warning `updErr` en `tests/integration/rls-matrix.test.ts:259` — limpieza menor pendiente.
4. Si el origen productivo debe derivarse del request (y no de `NEXT_PUBLIC_SITE_URL`), follow-up documentado en `.env.example:20`.

No se implementó código adicional en esta fase (solo sync de specs + move a archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (1 replacement 1:1 + 1 dominio nuevo; 0 requirements eliminados).*
