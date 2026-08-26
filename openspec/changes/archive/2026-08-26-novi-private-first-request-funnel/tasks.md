# Tasks: Novi private-first — funnel de solicitudes

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas | A: 220–320; B: 180–280; C: 180–260 |
| Riesgo presupuesto 400 | High (agregado); cada slice queda bajo 400 |
| PRs encadenados | Yes |
| División sugerida | PR A → PR B → PR C, stacked-to-main |
| Estrategia | ask-always; decisión antes de aplicar |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unidad | Entregable | PR/commit | Dependencia y rollback |
|---|---|---|---|
| A | Intake público persistido y confirmado | PR A / `feat(requests): add public intake` | Base actual; desactivar CTA/ruta/action y conservar tabla |
| B | Bandeja y handoff interno | PR B / `feat(requests): add internal handoff` | Requiere A **y gate P1**; revertir UI/acciones sin tocar A |
| C | Evidencia y abuso endurecido | PR C / `test(requests): harden funnel` | Requiere A/B; retirar controles nuevos sin borrar datos |

## Fase 1: Slice A — intake público seguro

- [x] 1.1 **RED:** añadir tests Vitest para `src/lib/validation/service-request.ts`: normalización, campos/límites, fecha, consentimiento, honeypot, clave opaca y códigos seguros.
- [x] 1.2 Crear `supabase/migrations/*_create_service_requests.sql`: tabla separada, `public_ref`, HMAC/idempotencia únicos, checks, estados, índices, trigger `updated_at`, FK nullable a `events`; RLS anon solo `INSERT`, sin `SELECT/UPDATE/DELETE`.
- [x] 1.3 **GREEN:** implementar schema y `src/lib/actions/service-requests.ts`: validar, rechazar abuso, generar `requestId`/referencia, insertar solo columnas públicas, resolver retry sin duplicar, loguear sin PII y no ofrecer WhatsApp ante fallo.
- [x] 1.4 Crear `src/app/request/page.tsx` y componentes cliente mínimos con React Hook Form: éxito/error genérico, consentimiento, opción WhatsApp configurada; modificar `ClosingCta.tsx` a `/request` y actualizar su test/guards.
- [x] 1.5 Verificar `pnpm test`, `pnpm lint`, `pnpm tsc --noEmit`, `pnpm build`; aceptar solo si no crea `events`, no expone admin y el CTA conserva la composición visual.

### Slice A remediation (review follow-up)

- [x] 1.6 **RED/GREEN:** require `SERVICE_REQUEST_HMAC_SECRET` with no predictable fallback and return a safe configuration error when absent.
- [x] 1.7 **RED/GREEN:** check idempotency before cooldown, return configured WhatsApp on duplicate confirmation, and record cooldown only after persistence succeeds.
- [x] 1.8 **RED/GREEN:** close the anonymous direct INSERT boundary; the public action uses a server-only service-role client with the existing Zod/HMAC contract.
- [x] 1.9 Run focused and full unit tests plus lint, typecheck, and build; preserve the P1 auth/RLS gate and document remaining runtime evidence gaps.

### Slice A remote drift remediation (2026-08-24)

- [x] 1.8a **RED/GREEN:** add the forward-only migration `20260824000005_close_service_request_anonymous_insert.sql` to revoke table and column-level `anon` INSERT privileges, drop the deployed anonymous validation policy, and reassert the least-privilege `service_role` INSERT grant without dropping authenticated admin policies. Remote application remains a deployment step; no data was changed here.

## Fase 2: Slice B — operación interna y handoff

- [x] 2.1 **Gate P1 obligatorio:** auth, autorización de pertenencia admin y RLS restrictivo son verificables; el gate P1 queda completo para habilitar la siguiente operación interna, sin usar PII sintética como datos reales.
- [x] 2.1a **Gate implementation:** internal admin surfaces and event/storage server actions require an authenticated user with the `admin` app-metadata role on every call.
- [x] 2.1b **Gate migration:** add a forward migration removing permissive `events` policies; preserve anonymous published-invitation reads and restrict internal event/storage mutations to admins.
- [x] 2.1c **Runtime evidence:** migration `lock_down_internal_events` is applied remotely as `20260824001802`; signed REST checks verified anonymous published-only event visibility, staff denial, admin event visibility, and Storage upload denial/allowance (`anon` 400, `staff` 400, `admin` 200; admin cleanup 200). Integration/RLS tooling is not installed in this project.
- [x] 2.1e **RED/GREEN:** add unit contracts for generic login errors, the Next.js 16 `proxy()` delegation/matcher, and the password sign-in form.
- [x] 2.1f Implement `/login` with the Supabase browser SSR client, password sign-in, safe generic errors, and redirect to `/admin/events`; add logout to the authenticated admin shell.
- [x] 2.1g Replace the root middleware convention with `src/proxy.ts`, delegating cookie refresh to the existing Supabase session updater; preserve the `app_metadata.role === 'admin'` rule.
- [x] 2.1h **Manual runtime evidence:** signed REST password login and anonymous/staff/admin API checks were completed for disposable users; manual browser checks confirmed admin login at `/login` redirects to `/admin/events`, reload preserves the session, logout blocks admin access, and staff login is blocked. Synthetic credentials were used only for validation and must be removed or rotated. Keep Slice B inbox/handoff and Slice C hardening pending.
- [x] 2.2 **RED/GREEN:** crear `src/lib/actions/service-request-admin.ts` con autorización en cada lectura/mutación; tests de listar/cambiar estado/notas/asociar `event_id`, rechazando anónimos y sin copiar brief a `draft_config`.
- [x] 2.2a **RED/GREEN:** añadir una migración forward que conceda `authenticated` `SELECT/UPDATE` sobre `service_requests` solo mediante políticas admin basadas en `app_metadata.role = 'admin'`; conservar anon sin lectura/mutación/delete, authenticated sin insert/delete y service-role insert.
- [x] 2.3 Crear `src/app/(admin)/admin/requests/page.tsx` y `[id]/page.tsx` con estados, detalle, notas y asociación manual; conservar `draft → publish` y publicar solo datos de `events`.
- [x] 2.4 Documentar procedimiento de handoff en `features/invitations/README.md`/README raíz y ejecutar gates completos; rollback: quitar ruta/acciones sin modificar solicitudes ni `events`.

### Compatibility follow-up

- [x] 2.5 Migrar la configuración server-only a `SUPABASE_SECRET_KEY`, conservar `SUPABASE_SERVICE_ROLE_KEY` como fallback temporal documentado, y cubrir selección/fallo seguro con tests sin tocar browser keys, HMAC, RLS o auth.

## Fase 3: Slice C — endurecimiento y evidencia

- [x] 3.1 Revisar la disponibilidad de capas: integración (`@testing-library/react`/MSW) y E2E (Playwright) no están instaladas; documentar honestamente la ausencia y conservar contratos unitarios/SSR, sin inventar cobertura. Fresh verification confirma esta ausencia.
- [x] 3.2 Reemplazar cooldown en memoria por rate limit distribuido/configurado, límites operativos y métricas de `requestId`, códigos, latencia y estados; nunca registrar PII/IP/clave. La migración remota ya está aplicada y su límite RLS/execute fue confirmado por evidencia SQL remota.
- [x] 3.3 Revisar retención, copy de privacidad y alertas de abuso; actualizar solo docs afectadas y repetir `pnpm test`, lint, typecheck y build. Los gates locales y `git diff --check` pasan en la verificación fresca.

### Slice C verification caveat

Resolved by focused coverage in `src/lib/actions/service-requests.test.ts`: invalid `SERVICE_REQUEST_RATE_LIMIT_MAX` and `SERVICE_REQUEST_RATE_LIMIT_WINDOW_SECONDS` values now have dedicated passing tests proving the action fails closed without limiter calls, persistence, or WhatsApp confirmation. No implementation change was necessary because the existing `rateLimitConfig()` path already returns the safe configuration failure.

## Fuera de este cambio

Auth/RLS completo del editor/admin es un issue P1 separado y hard gate antes de PII real u operaciones de producción. No incluir editor público, cuentas, CRM, billing, AI, templates ni refactors.

## Prior fresh-context verification before remote remediation (2026-08-24)

- Local gates pass: `pnpm test` (36 files, 184 tests), lint, typecheck, build, and `git diff --check`.
- All implementation slices A, P1/Auth, B, and C have local code/test evidence and their TDD evidence tables remain present.
- **BLOCKER:** linked remote schema inspection shows `service_requests anonymous validated insert` plus anonymous column INSERT grants still exist. This contradicts task 1.8's closed anonymous boundary and the current server-only action. The change is not acceptance-ready until remote grants/policy are reconciled and verified again.
- **Historical remediation state:** migration `20260824000005_close_service_request_anonymous_insert.sql` reconciles both table- and column-level anonymous INSERT privileges and removes the stale policy while preserving the service-role intake grant and authenticated admin policies. At that earlier point it had not been applied remotely; this is superseded by the final verification below.
- Non-blocking gaps: integration/MSW, Playwright, and coverage tooling are absent; the existing Vite config warning remains; no commit/PR was created.
- Latest documentation records synthetic credential/fixture cleanup as complete and no real PII use; historical remove/rotate reminders are retained as audit history.

## Final fresh-context verification after remote remediation (2026-08-24)

- [x] Remote migration `20260824000005_close_service_request_anonymous_insert.sql` applied and independently confirmed: `anon` has no table or column-level `INSERT` privilege on `public.service_requests`, the anonymous validation policy is absent, and `service_role` retains `INSERT`.
- [x] Prior remote migrations for `service_requests`, internal `events`/Storage RLS, admin request access, and distributed rate limiting are present and evidenced.
- [x] Required local gates passed: `pnpm test` (36 files, 184 tests), `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and `git diff --check`.
- [x] Strict-TDD audit reconciled: all reported TDD tables remain present, referenced tests exist and pass, and no trivial assertion patterns were found.
- [x] Entire change verdict: **PASS WITH WARNINGS**. No task remains incomplete; integration/MSW, Playwright, coverage, and live end-to-end submit/RPC execution remain unavailable and are not claimed.
