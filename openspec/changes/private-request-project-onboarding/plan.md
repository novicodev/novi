# Plan: solicitud, conversión y onboarding privado

## Fuente de verdad

Este cambio reemplaza el supuesto anterior de onboarding público que crea la
jerarquía completa. El flujo correcto es:

```text
PÚBLICO
/request → service_request → qualified

ADMIN
Solicitud qualified → Crear proyecto
→ customer + order + project(draft) + event(draft)
→ service_request.status = converted
→ service_request.project_id = project.id
→ registrar pago manual suficiente
→ activación administrativa → generar /start/:token

CLIENTE CONVERTIDO
/start/:token → completa evento + brief + assets
→ checkpoints reanudables
→ finalizar → project.status = ready
```

`/request` es el único canal público de adquisición. `/start/:token` no crea
solicitudes, clientes, órdenes, proyectos ni eventos.

## Solicitud pública

- `/request` muestra el formulario comercial `RequestForm`.
- La landing usa un CTA principal: “Solicitar mi invitación”.
- El envío crea únicamente `service_requests.status = new`.
- Conserva referencia opaca, consentimiento y evidencia comercial persistida.
- Tras guardar, muestra cotización original y CTA principal opt-in «Continuar por WhatsApp» cuando hay número válido; sin redirección ni contacto/notas/token en el mensaje.
- Sin número válido conserva referencia/cotización y seguimiento por el canal elegido.
- No crea ninguna entidad productiva.

## Conversión administrativa

- `service_requests` incorpora `project_id uuid null`, FK a `projects` e índice
  único parcial.
- El estado `converted` se agrega al contrato de solicitudes.
- `event_id` se conserva solo para compatibilidad histórica; no se escribe en
  conversiones nuevas.
- Una solicitud `qualified` muestra “Confirmar pedido”. Solicitudes convertidas
  muestran “Abrir proyecto” y nunca duplican.
- El cierre precarga una única configuración desde el snapshot de solicitud y
  conserva correcciones explícitas de diseño/extras/precio, con motivo de ajuste
  y auditoría existentes. No exige paquete ni plantilla ni datos de producción.
- El RPC administrativo crea atómicamente cliente, orden, proyecto `draft`,
  evento `draft`, vínculo `project_id`, estado `converted` y
  actividad.
- Confirmar no emite acceso ni grants. Pago/anticipo suficiente permite activación
  administrativa idempotente; correcciones de pago mantienen los gates.
- La ficha admin muestra cotización original, contacto/evento/fecha, estado y
  origen existente; históricos sin snapshot indican Por confirmar.
- `service_requests.message` se muestra como referencia; no se copia
  automáticamente al brief.

## Creación administrativa directa

- Sigue permitida para casos internos o excepcionales.
- Requiere una razón operativa validada de 10–500 caracteres.
- No es un canal público ni una conversión implícita.
- Registra `project_created_directly` con el administrador y la razón.

## Acceso privado `/start/:token`

- Nueva tabla privada `project_onboarding_access`:
  - `project_id` único.
  - `token_hash`; nunca se persiste el token en claro.
  - `status`: `active | completed | revoked`.
  - `revision` para concurrencia.
  - administrador emisor y timestamps de uso, reapertura, rotación y revocación.
- Token aleatorio de alta entropía, sin expiración automática.
- Reabrir: `completed → active`, conserva el token e incrementa `revision`.
- Revocar: `active → revoked`; el enlace deja de funcionar.
- Rotar siempre crea un token nuevo, invalida el anterior y deja el acceso en
  `active`, incluso si estaba `revoked`; incrementa `revision` y registra
  `rotated_at`.
- El acceso completado solo muestra confirmación hasta ser reabierto o rotado.
- Token inválido, anterior o revocado devuelve una respuesta indistinguible.
- El token solo autoriza operaciones del onboarding de su proyecto.

## Onboarding y checkpoints

- El onboarding privado comparte definiciones y componentes con el wizard
  declarativo, pero es una operación distinta de la conversión administrativa.
- Cada sección guarda de forma atómica y reanudable:
  - `events.form_answers`.
  - columnas operativas del evento.
  - `events.invitation_config` derivado por la transformación canónica.
  - `project_briefs` con definición, versión y revisión.
  - assets bajo `projects/{projectId}/assets/`.
  - sección/versión del wizard.
- Validación server-side, scope por token e idempotencia.
- Conflictos de revisión no sobrescriben datos; se solicita recarga.
- Assets pasan por validación de MIME, tamaño, cantidad y contención de ruta.
- Los checkpoints parciales mantienen `project.status = draft`.

## Finalización

- Se vuelve a validar token, estado `draft`, ruta declarativa, respuestas
  requeridas, brief, assets y configuración derivada.
- Una transacción:
  - persiste el último checkpoint;
  - marca el acceso `completed`;
  - cambia `draft → ready` si el proyecto sigue en `draft`;
  - registra `client_onboarding_completed`.
- La operación es idempotente.
- No publica la invitación ni aprueba el proyecto.
- Reabrir no retrocede proyectos que ya estén más avanzados que `draft`.

## Auditoría

`project_activity` incorpora `actor_kind`:

- `admin`: `actor_user_id` obligatorio.
- `client`: `actor_user_id = null`.
- `system`: `actor_user_id = null`.
- `legacy`: reservado para filas históricas cuyo origen no puede demostrarse.

Las actividades tokenizadas registran `actor_kind = client`,
`source = onboarding` y `onboarding_access_id`, sin guardar token ni PII.
La migración histórica clasifica solo por evidencia; lo ambiguo queda como
`legacy`.

## Compatibilidad

- El ciclo del proyecto sigue siendo:
  `draft → ready → in_progress → review → approved`.
- Publicación del evento/invitación permanece independiente.
- Eventos sin proyecto existentes siguen funcionando como legacy.
- La creación de eventos sueltos deja de ser el camino normal.
- La convergencia `invitation_config`/`draft_config` queda fuera de este cambio.
- No hay backfill de relaciones históricas.

## Trabajo pendiente de implementación

- [x] Completar el wizard privado declarativo con navegación por secciones,
  branching y filtrado por capabilities. (`ClientOnboardingForm` reescrito declarativo; `page.tsx` pasa `capabilities` + `wizardDefinition`)
- [x] Completar la experiencia administrativa de conversión precargada.
  (`RequestActions` filtra plantillas por `package_templates`; idempotencia `project_id` → Abrir proyecto)
- [x] Aplicar rate limiting específico a acciones tokenizadas. (20 req/min por token hash, en memoria, fail-closed, observable sin PII — específico a onboarding; ver `src/lib/actions/project-onboarding.ts#consumeOnboardingRateLimit`)
- [x] Implementar eliminación de assets desde el onboarding. (`deleteProjectOnboardingAsset` + UI botón Eliminar por fila)
- [x] Actualizar OpenSpec/ADR anteriores que todavía describen creación pública de
  proyectos desde `/request`. (ADR-0011, specs `service-request-intake` + `public-event-onboarding` + `event-onboarding`)
- [x] Reemplazar los E2E antiguos que esperan creación de proyecto desde `/request`
  por la secuencia solicitud → conversión → `/start/:token`. (`private-request-onboarding.spec.ts` + skips en legados)

## Aceptación

- `/request` crea solo una solicitud.
- Solicitudes no calificadas no se convierten.
- Conversión atómica crea una jerarquía y deja el proyecto en `draft`.
- Doble submit no duplica proyectos.
- `/start/:token` nunca crea jerarquía comercial.
- Checkpoints se reanudan entre dispositivos y respetan revisión.
- Reabrir conserva token; rotar lo reemplaza y reactiva el acceso.
- Finalización válida produce exactamente `draft → ready`.
- RLS, grants y RPC permanecen privados y fail-closed.
- Unit, integración, TypeScript, lint, build y E2E actualizados pasan.
