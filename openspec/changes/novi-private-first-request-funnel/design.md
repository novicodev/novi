# Diseño: funnel private-first de solicitudes

## Enfoque técnico

La landing sigue siendo RSC estática; su CTA apunta a `/request`. El formulario usa React Hook Form para UX y un esquema Zod compartido para validar otra vez en una Server Action. La acción persiste exclusivamente `service_requests`; la producción continúa manualmente en `/admin/events`. `events`, `draft_config`, `published_config` y `/{slug}` no participan en el submit.

## Decisiones de arquitectura

| Decisión | Elección | Alternativa descartada / razón |
|---|---|---|
| Fuente canónica | Tabla `service_requests` con `public_ref` opaco e `idempotency_hash` único | `events`: mezcla prospecto con producción y crea drafts huérfanos; WhatsApp-only: pierde trazabilidad |
| Persistencia pública | La acción usa un cliente `service_role` server-only con grant de columnas estrecho; `anon` no tiene `INSERT` directo ni policy | Insert anónimo: el cliente público podría saltarse la frontera server-only; `INSERT...SELECT` exigiría lectura pública |
| Abuso | Límites Zod + honeypot + rate limit atómico en PostgreSQL/Supabase por fingerprint HMAC, con ventana/máximo configurables, poda de evidencia a un día y logs estructurados seguros | Redis/servicio externo: no existe en el stack aprobado; el RPC mantiene el control dentro de Supabase |
| Reintento | Cliente envía clave opaca; servidor guarda HMAC de la clave y deriva la misma referencia; conflicto único devuelve confirmación equivalente sin actualizar | Crear otra fila o sobrescribir: duplica o muta el intake |
| Privacidad | Anónimo solo puede insertar; `SELECT/UPDATE/DELETE` y todo editor/admin requieren sesión autenticada y autorización explícita | “Oculto por URL” o confianza contextual no es seguridad |

La autorización interna debe depender de una función/política de pertenencia administrativa definida por el issue P1 de auth/RLS. Hasta existir y probarse, no se deben guardar PII real ni operar producción real; la tabla aislada no convierte el admin existente en privado.

## Datos y flujo

Migración nueva, aditiva: `service_requests(id uuid, public_ref text unique, idempotency_hash text unique, status check(new/contacted/qualified/in-production/delivered/rejected), contact_name, contact_channel, contact_value, event_type, event_date date null, message text null, consent_at timestamptz, source text, internal_notes text null, event_id uuid null references events(id), created_at, updated_at)`, checks de longitud/consentimiento y índices por `status`, `created_at`. No copiar el brief a `draft_config`; `event_id` solo se escribe al iniciar producción.

```text
Landing → /request → Zod/normalización → honeypot/cooldown
                                   → rate-limit RPC → INSERT service_requests → confirmación + /WhatsApp
Equipo autenticado/autorizado → bandeja/acción de handoff → event draft → publish → /slug
```

## Interfaces y errores

Crear `src/lib/validation/service-request.ts`, `src/lib/actions/service-requests.ts` y `src/app/request/page.tsx` (con componentes de formulario); modificar `ClosingCta.tsx` y la documentación. La acción acepta solo `{contactName, contactChannel, contactValue, eventType, eventDate?, message?, consent, honeypot?, idempotencyKey}`. Devuelve `{success:true,data:{reference, whatsappUrl?}}` o `{success:false, code, error, requestId}`. Códigos estables: `VALIDATION_ERROR`, `RATE_LIMITED`, `ABUSE_REJECTED`, `PERSISTENCE_ERROR`; nunca traceback, mensaje Supabase ni PII. Sin persistencia confirmada no hay WhatsApp. La URL usa número comercial de configuración y solo `public_ref` en el texto.

La bandeja B añade `src/app/(admin)/admin/requests/**` y acciones autenticadas para listar, cambiar estado, notas y asociar un evento existente/recién creado; cada mutación valida autorización, conserva trazabilidad y jamás acepta esos campos desde la frontera pública.

## Bounded P1 auth validation slice

Before the inbox/handoff work, the team now has a minimal real Supabase Auth entry
flow for manual validation. `/login` uses the browser SSR client and
`signInWithPassword`, redirects successful sessions to `/admin/events`, and shows
one generic error for provider/configuration failures. The admin shell exposes
client-side sign-out for repeatable manual checks. The root `src/proxy.ts` exports
the Next.js 16 `proxy()` convention and delegates every application request to
`updateSession`, preserving refreshed Supabase cookies; no root `middleware.ts`
is retained. This follows the current Next.js 16 documentation (Context7:
`/vercel/next.js`, proxy file convention and middleware-to-proxy migration).

The existing `hasAdminAccess` contract remains authoritative: only
`user.app_metadata.role === 'admin'` grants access. `user_metadata` is never
consulted. Manual validation must use disposable accounts and must cover
anonymous, non-admin, and admin sessions before real PII or handoff operations.

## Seguridad, pruebas y operación

Policies: `anon INSERT` y su policy no existen; solo el cliente `service_role` server-only conserva un grant de columnas estrecho. `anon SELECT/UPDATE/DELETE` sigue denegado. `authenticated` tendrá lectura/actualización solo mediante autorización admin verificable; las políticas actuales permisivas de `events` siguen siendo un hard gate P1 y no se “compensan” con rutas escondidas. TDD estricto: primero tests Vitest para schema, normalización, HMAC/idempotencia, honeypot, contratos de error y aislamiento; luego acción mockeada. Ejecutar `pnpm test`, `pnpm lint`, `pnpm tsc --noEmit`, `pnpm build`. #10 queda como cobertura integración/E2E futura (Playwright aún no instalado).

Registrar únicamente `requestId`, resultado (`accepted`/`rejected`), código estable y latencia; nunca nombre, contacto, mensaje, IP cruda ni clave. Alertar por picos de rechazo/error agregando códigos y estados. El rate-limit RPC usa solo fingerprints HMAC y poda filas con más de un día. Rollback: desactivar CTA/ruta y action, conservar filas; retirar la migración de rate limit solo si no hay dependencias, sin tocar `events`.

## Entrega revisable y trazabilidad

Slices stacked-to-main, cada uno reversible y menor de 400 líneas: **A** migración/schema/action/form/éxito/WhatsApp/tests; **B** bandeja y handoff manual (solo tras gate P1); **C** rate limit distribuido, integración/E2E y observabilidad endurecida. No diseñar auth SaaS pública, billing, editor ni permisos generales.

`#9` registry futuro; `#10` riesgo y pruebas; `#11` editor schema-driven; `#12` refactor; `#13` personalización; `#14` AI: todos posteriores. `#15` solo higiene documental afectada. PR fusionado `#16` se conserva: landing, tokens, guards y composición; únicamente cambia el destino/copy del CTA.

## Preguntas abiertas

- Confirmar campos, copy, número WhatsApp, retención y quién será admin.
- Crear/aceptar el issue P1 de auth, autorización y RLS antes de PII/operación real.

## Slice B implementation note

The bounded handoff surface is implemented as server actions plus two server-rendered admin routes. `getAuthorizedClient()` is called for every request read and mutation; status, note, and event-id inputs are validated before database work. Association updates only `service_requests.event_id`, so no action accepts or writes `draft_config` and no event is created automatically. UI forms invoke the actions from a small client component while the existing admin group guard remains the route boundary.
