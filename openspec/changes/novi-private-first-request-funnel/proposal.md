# Proposal: Novi private-first: funnel de solicitudes

Novi venderá invitaciones interactivas como servicio privado: la landing convierte, el equipo produce y solo la invitación publicada llega a la web.

## Intent

Reemplazar el CTA al admin por un funnel trazable con consentimiento y handoff humano al ciclo `draft → edit → publish`. WhatsApp complementa, no reemplaza, el registro.

## Scope

### In Scope
- Formulario público con Zod server-side: nombre, contacto, tipo, fecha aproximada, mensaje y consentimiento.
- Tabla `service_requests` separada de `events`: `new`, timestamps, notas, `event_id` nullable; confirmación y WhatsApp opcional con ID no sensible.
- RLS/privacidad, PII mínima, validación, anti-spam, observabilidad y tests de contrato/action; lint, typecheck y build.
- Handoff manual documentado; asociar request→event solo al iniciar producción.

### Out of Scope
- Editor/autoservicio público, cuentas, roles, multi-tenant, billing, checkout o SaaS.
- Creación automática de eventos, CRM, analytics, AI, templates nuevos o refactors del renderer.
- Auth completa, rate limiting distribuido y Playwright iniciales; son hardening/condición para PII real.

## Capabilities

### New Capabilities
- `service-request-intake`: captura, persistencia, confirmación, privacidad y handoff.

### Modified Capabilities
- `public-landing`: CTA/copy de solicitud.
- `event-management`: asociación opcional preservando `draft/published`.

## Approach

Usar App Router, Server Actions, Zod y Supabase. “Privado” significa no exponer editor/cuentas; antes de datos reales, lectura interna autenticada y RLS sin `select` anónimo. El insert mínimo/observable se ejecuta únicamente con el cliente `service_role` server-only; `anon` no conserva policy ni grants de INSERT. Separar `request` de `event`.

### Bounded follow-up: real Auth session flow

To unblock manual P1 validation without implementing the request inbox, this
slice adds only a `/login` password sign-in form, admin logout, and Supabase SSR
session-cookie refresh through the current Next.js 16 `proxy.ts` convention.
Successful sign-in redirects to `/admin/events`; all failures are generic. The
existing authorization contract remains strict: only
`app_metadata.role === 'admin'` is accepted, never `user_metadata`. Context7's
current Next.js documentation was checked before choosing `proxy.ts` over the
deprecated `middleware.ts` convention.

**Slices stacked-to-main (ask-always, ≤400 líneas):** A—landing, schema/migration/RLS/action, éxito/WhatsApp y tests. B—bandeja, estados/notas, asociación manual y E2E cuando exista Playwright.

## Affected Areas

`src/app` y `src/components/landing` (CTA/formulario); `src/lib/actions` y `src/lib/validation` (acción); `supabase/migrations` (tabla/checks/RLS); `src/app/(admin)/admin/events` (handoff); `openspec/specs/*` y docs (contratos).

## Issues y PR afectados

`#9`, `#11`, `#12`, `#13`, `#14`: posteriores, no bloquean. `#10`: riesgo directo; contratos ahora, E2E en hardening. `#15`: limpiar docs afectadas. PR fusionado `#16`: conservar landing, tokens y guards; cambiar solo CTA.

## Risks

| Risk | Mitigation |
|---|---|
| PII/RLS permisivo | tabla aislada, no-select público, auth previa. |
| Spam | honeypot/cooldown, límites Zod, rate limit posterior. |
| >400 líneas/acoplamiento | slices reversibles, sin auto-crear `event`. |

## Rollback Plan

Revertir CTA, formulario y action. Preferir deshabilitar ruta/policies y conservar tabla; migrar atrás solo sin dependencias. No tocar `events`.

## Documentation Impact

- [x] Actualizar specs `public-landing`/`event-management` y docs afectadas.
- [x] Crear ADR “Private-first intake separado de events”.
- [ ] No limpiar documentación no relacionada.

## Dependencies

Confirmar campos, copy, canal y lectores.

## Success Criteria

- [ ] Envío válido → confirmación y WhatsApp opcional.
- [ ] Fila minimizada, validada, aislada y no legible anónimamente.
- [ ] Handoff manual sin eventos huérfanos.
- [ ] `pnpm test`, lint, typecheck y build pasan; E2E queda definido para B.
