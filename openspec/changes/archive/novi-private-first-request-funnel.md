# Archive Report — novi-private-first-request-funnel

**Change**: `novi-private-first-request-funnel` — Funnel private-first de solicitudes: la landing convierte vía intake público `/request`, el equipo produce internamente y solo la invitación publicada llega a la web. Tabla `service_requests` separada de `events`, gate P1 de auth/RLS del editor/admin cerrado (`/login` + `proxy.ts` + policies admin), handoff manual trazable, rate limit distribuido y observabilidad sin PII.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-26
**Mode**: `openspec` (filesystem fuente primaria; réplica Engram `sdd/novi-private-first-request-funnel/archive-report`)
**Branch**: `main` — slices A/B/C stacked-to-main mergeados a main días antes del archive (sin PR único; cadena por slices según forecast de tasks.md).
**Verify**: PASS WITH WARNINGS (final fresh-context verification tras remediación remota) — 31/31 tasks, gates locales verdes, frontera anónima INSERT confirmada en el proyecto remoto vinculado; sin CRITICAL abierto.

---

## Executive Summary

El funnel private-first quedó completo en sus tres slices **A** (landing CTA → `/request`, migración `service_requests` con RLS sin lectura anónima, server action con Zod/HMAC/idempotencia, éxito + WhatsApp opcional con referencia opaca), **gate P1** (auth obligatoria en superficies internas: helper fail-closed compartido, guards por llamada en actions de events/storage, migración forward `lock_down_internal_events` aplicada remotamente como `20260824001802`; `/login` password sign-in con errores genéricos, logout en el shell admin, refresh de cookies vía la convención Next.js 16 `proxy.ts`; regla intacta: solo `app_metadata.role === 'admin'`, nunca `user_metadata`) y **B/C** (bandeja interna `/admin/requests` con estados/notas/asociación manual `event_id` sin copiar brief a `draft_config`; endurecimiento: cooldown reemplazado por RPC distribuido `consume_service_request_rate_limit` SECURITY DEFINER service-role-only, retención 1 día, fingerprints HMAC, logs solo `requestId/código/latencia/estado`).

La deriva remota detectada en verificación fresca (policy anónima `service_requests anonymous validated insert` + grants column-level de INSERT aún vivos) se cerró con la migración forward-only `20260824000005_close_service_request_anonymous_insert.sql`, aplicada e independientemente confirmada en remoto: `anon` SIN privilegio INSERT table- ni column-level sobre `public.service_requests`, policy ausente, `service_role` conserva INSERT. Veredicto final del change: **PASS WITH WARNINGS** — las warnings restantes son límites de capa de evidencia (integración/E2E/coverage no instaladas; evidencia remota de estado de schema, no submit vivo), no fallas conocidas de implementación. Archivado 2026-08-26: deltas mergeados a specs main (`event-management` ×2 MODIFIED, `public-landing` ×1 MODIFIED) + dominio nuevo `service-request-intake` creado wholesale + move a archive.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `event-management` | **Updated (delta merge)** | 2 requirements MODIFIED aplicados: (1) **"Manual Request Handoff"** reemplazado in-place — ahora explicita la frontera de autenticación (solo operación interna autenticada escribe la asociación), trazabilidad y no-conversión del brief en `draft_config`; escenarios nuevos "Anonymous handoff is rejected" y "Request handoff does not write event configuration". (2) **"Authenticated Admin Session Entry"** — marcado MODIFIED en el delta pero SIN base en el spec main (nunca había requirement de sesión admin); se resolvió como append (ADDED-equivalente): `/login` SSR, redirect a `/admin/events`, errores genéricos, logout, refresh vía `proxy.ts`, autorización solo `app_metadata.role`. |
| `public-landing` | **Updated (delta merge)** | Requirement MODIFIED **"Public Request Boundary"** reemplazado in-place: fija el contrato mínimo del intake (insert validado mínimo + confirmación genérica), prohíbe explícitamente acceso editor/admin, añade escenarios "Public submission boundary" y "WhatsApp remains secondary". |
| `service-request-intake` | **Created (wholesale)** | Dominio NUEVO sin spec main previa → delta copiado íntegro a `openspec/specs/service-request-intake/spec.md`: 7 requirements (Minimal Isolated Request Record, Server Validation and Consent, Narrow Public Boundary and Abuse Controls, Safe Retry and Optional WhatsApp Handoff, Internal Manual Handoff, Operational Errors and Security Gate, Bounded Operational Evidence). |

> **Total**: 3 dominios sincronizados (2 delta merges, 1 dominio nuevo). Merge NO destructivo: 0 requirements eliminados en ningún dominio; los 5 requirements pre-existentes de `event-management` y los 8 de `public-landing` quedan untouched salvo los replacements 1:1 declarados por los deltas. Verificación estructural post-merge: event-management 7 requirements, public-landing 9, service-request-intake 7.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | 31/31 (100%) — Fases 1–3 + remediaciones Slice A/P1/Slice C | `tasks.md` (0 checkboxes abiertos; conteo grep) |
| Verify | PASS WITH WARNINGS (sin CRITICAL abierto) | `verify-report.md` — verificación final fresh-context tras remediación remota |
| Tests (última corrida registrada del change) | ✅ 36 files / **184 tests** unit hermético · lint ✅ · `tsc --noEmit` ✅ · build ✅ · `git diff --check` ✅ | verify §Final build and test evidence |
| Frontera remota | ✅ Confirmada: `anon` sin INSERT (table/column) en `service_requests`, policy anónima ausente, `service_role` conserva INSERT; rate-limit RPC `SECURITY DEFINER` ejecutable solo por `service_role` | verify §Remote evidence (dump + migration list del proyecto vinculado) |
| Cobertura | ➖ no disponible (@vitest/coverage-v8 ausente) — informativo | verify |
| Integración/E2E | ➖ No instaladas al momento del change (@testing-library/react/MSW, Playwright) — ausencia documentada honestamente, sin cobertura inventada | verify §Test Layer Distribution |

---

## Verification Gates (según verify-report final)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm test` (hermético) | ✅ 36 files / 184 tests | warning Vite CommonJS/ESM pre-existente, no bloqueante |
| `pnpm lint` / `pnpm exec tsc --noEmit` | ✅ exit 0 / ✅ exit 0 | — |
| `pnpm build` | ✅ | rutas request, login y admin-requests compilan |
| Migración `20260824000005_close_service_request_anonymous_insert.sql` | ✅ aplicada y verificada en remoto | cierre del blocker de privacidad; contrato cubierto por tests focused (rls 4/4 tras RED intencional) |
| Strict-TDD audit | ✅ reconciliado | tablas TDD presentes; tests referenciados existen y pasan; sin patrones triviales |
| Coherence design | ✅ | rate limit dentro de Supabase, fingerprints HMAC, fail-closed, idempotencia antes del limiter, observabilidad correlation-only |

---

## Warnings & Risks (heredados de verify, no bloquean archive)

**WARNING 1 — Capas de evidencia no instaladas**: integración/MSW, Playwright y coverage ausentes ⇒ sin prueba end-to-end a nivel repo del submit/RPC/RLS vivo; la evidencia remota confirma estado de schema y privilegios, no un submit aceptado/denegado vivo. Sugerencias registradas en verify: añadir esas capas en work-unit intencional separado + smoke test en entorno desechable.

**WARNING 2 — Anomalía de merge resuelta conservadoramente**: el delta marca "Authenticated Admin Session Entry" como MODIFIED, pero el requirement no existía en el spec main (el bounded follow-up de auth se implementó dentro de este change sin haber sync-eado su requirement antes). Resolución: append (ADDED-equivalente) — no destructivo, semántica del delta preservada íntegra.

**WARNING 3 — Vite config warning** (CommonJS/ESM) durante Vitest — pre-existente, no introducido por el change.

**Regla `rules.archive`** («Advertir antes de mergear deltas destructivos»): NO aplica destructivo — 0 requirements eliminados en cualquier dominio; solo replacements 1:1 declarados + 1 append + 1 dominio nuevo.

---

## Archive Contents

Movido `openspec/changes/novi-private-first-request-funnel/` → `openspec/changes/archive/2026-08-26-novi-private-first-request-funnel/` (prefijo ISO, convención de archives previos):

- `proposal.md` ✅ — intent private-first, scope in/out, capabilities new/modified, slices stacked-to-main, rollback
- `exploration.md` ✅ — recomendación intake privado pre-editor
- `doc-review-report.md` ✅ — posicionamiento private-first, límite público vs interno, dependencia P1 dura, ADR-0004
- `specs/event-management/spec.md` ✅ — delta (2 MODIFIED) — también mergeado a `openspec/specs/event-management/spec.md`
- `specs/public-landing/spec.md` ✅ — delta (1 MODIFIED) — también mergeado a `openspec/specs/public-landing/spec.md`
- `specs/service-request-intake/spec.md` ✅ — dominio nuevo — también copiado wholesale a `openspec/specs/service-request-intake/spec.md`
- `design.md` ✅ — persistencia segura del intake (aislado, `public_ref` opaco, HMAC, RLS)
- `tasks.md` ✅ — 31/31 `[x]` (incluye remediaciones 1.6–1.9, 1.8a, gate P1 2.1a–h, compat 2.5, endurecimiento 3.1–3.3)
- `apply-progress.md` ✅ — evidencia TDD RED→GREEN por slice
- `verify-report.md` ✅ — PASS WITH WARNINGS final (remediación remota incluida)
- `archive.md` ✅ — este reporte

Hermano pointer (convención de archives previos): `openspec/changes/archive/novi-private-first-request-funnel.md` = copia idéntica de este reporte.

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — 2 deltas mergeados + 1 dominio nuevo creado
- [x] Change folder movido a archive con prefijo ISO — `openspec/changes/` ya no contiene changes activos
- [x] Archive contiene todos los artefactos (proposal, exploration, doc-review, specs ×3, design, tasks, apply-progress, verify-report, archive.md)
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio

Réplica Engram (mode openspec, mirror): `sdd/novi-private-first-request-funnel/archive-report` = #980 (obs-eff0ec93cdd3730b). Observaciones fuente relevantes: explore #796 · proposal #797 · design/persistencia #802 · apply Slice A #807/#809 (+summary #810) · gate P1 #813 · evidencia runtime P1 #816 · verify Slice C #885/#884/#886 · verify final PASS #811.

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/event-management/spec.md` — **Updated** ("Authenticated Admin Session Entry" añadido; "Manual Request Handoff" reemplazado con frontera auth + no-copia de brief)
- `openspec/specs/public-landing/spec.md` — **Updated** ("Public Request Boundary" con contrato mínimo de insert/confirmación y WhatsApp secundario)
- `openspec/specs/service-request-intake/spec.md` — **Created** (capability nueva completa, 7 requirements)

Próximos changes deben leer estas specs como baseline; modificarlas requiere nuevo delta spec (no editar directo).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 31/31 tasks, gates verdes, frontera anónima INSERT cerrada y confirmada en remoto, gate P1 auth/RLS del editor/admin completo. Sin CRITICAL abierto; warnings = límites de capa de evidencia documentados.

**Next (post-archive)**:
1. Integración/E2E/coverage cuando se introduzca la tooling intencionalmente (work-unit separado).
2. Smoke test de submit aceptado/denegado/retry/retención en entorno desechable seguro.
3. Pendientes del repo: pase higiene docs (doc-review #8); STEP 2 refactor/editor + ComponentDefinition layer; migración de grants explícita ≤2026-10-30 (auto_expose_new_tables deprecado — MUST NOT re-exponer `draft_config` ni relajar la frontera de `service_requests`).

No se implementó código adicional en esta fase (solo sync de specs + move a archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (2 replacements 1:1 + 1 append + 1 dominio nuevo; 0 requirements eliminados).*
