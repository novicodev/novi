# service-request-intake Specification

> Commercial acquisition and package capability authority are superseded by [base-addons-activation](../base-addons-activation/spec.md) / ADR 0024. Historical storage and unaffected legacy contracts remain preserved.

## Propósito

Slice private-first: captar una solicitud trazable sin convertirla en `event`; producción e invitación publicada permanecen separados.

**Slices:** A cubre landing, schema/RLS/action, éxito/WhatsApp y contratos. B cubre bandeja, notas, asociación y E2E; B no habilita PII real sin gate P1.

Actualizado vía `novi-project-brief-collaboration` (2026-09-01): `service_requests` sigue siendo el intake record y `message` NO es el brief canónico; sin flujo request→proyecto, handoff genérico ni sincronización automática en el MVP; intake público no lee ni muta proyectos/briefs/events/tasks/activity/assets.

## Requirements

### Requirement: Minimal Isolated Request Record

El sistema MUST persistir `service_requests` separado de `events`, con contacto, brief, consentimiento, `status='new'`, timestamps, notas internas y `event_id` nullable. El insert público MUST rechazar `status`, `notes` y `event_id`; no crea drafts.

#### Scenario
- GIVEN un formulario con campos válidos y consentimiento afirmativo
- WHEN se ejecuta la acción pública
- THEN crea una fila `new`, registra consentimiento y devuelve confirmación y referencia opaca

#### Scenario
- GIVEN una solicitud recién creada
- WHEN termina el submit
- THEN no existe `events` nuevo, draft, slug ni configuración asociado

### Requirement: Server Validation and Consent

La acción MUST validar server-side con Zod longitudes, contacto, tipo, fecha y consentimiento. Debe devolver errores seguros y no persistir valores inválidos, HTML ni metadata innecesaria.

#### Scenario
- GIVEN mensaje excedido, tipo desconocido o consentimiento ausente
- WHEN se envía la acción
- THEN responde error testeable, no inserta fila ni revela detalles de Supabase

### Requirement: Narrow Public Boundary and Abuse Controls

 El endpoint MUST limitarse al insert validado ejecutado por el servidor con el cliente `service_role`; MUST NOT conceder a `anon` ningún privilegio o policy de `INSERT` directo sobre `service_requests`. MUST NOT permitir lecturas internas ni conceder sesión, rol o editor. MUST aplicar honeypot y un rate limit distribuido/configurado mediante Supabase; rechazos genéricos y observables.

#### Scenario
- GIVEN honeypot completado o límite/cooldown excedido
- WHEN llega el submit
- THEN no persiste, responde sin PII ni razón explotable y registra un evento sin contenido sensible

#### Scenario
- GIVEN el rate-limit RPC no está disponible o su configuración es inválida
- WHEN llega un submit nuevo
- THEN la acción falla cerrada sin insertar ni ofrecer WhatsApp, y registra solo `requestId`, código, latencia y estado

#### Scenario
- GIVEN un visitante sin sesión
- WHEN inspecciona respuesta, errores o rutas públicas
- THEN no obtiene filas, IDs secuenciales, drafts, eventos, notas, cookies ni navegación admin

### Requirement: Safe Retry and Optional WhatsApp Handoff

La acción MUST aceptar una clave opaca de idempotencia sin duplicar ni cambiar la fila. Después de persistir, WhatsApp MUST ser el CTA principal opt-in cuando exista un número válido. El mensaje MUST incluir referencia opaca, diseño/variante, nombres de addons y total/moneda de la evidencia guardada; MUST NOT incluir contacto, notas, archivos ni token. No hay apertura ni redirección automática y la solicitud sigue siendo el registro canónico. Sin `NEXT_PUBLIC_WHATSAPP_NUMBER` válido se omite el enlace, se conserva confirmación/referencia/cotización y se informa que el equipo contactará al cliente; el despliegue MUST documentar este requisito pendiente.

La solicitud comercial configurada MUST conservar `commercial_snapshot` versión 1 con identidad/nombre de diseño y variante, base, addons individuales, moneda y total revisado. El servidor MUST calcular importes desde `pricing.ts` y comparar la evidencia revisada completa antes del insert. Si cambió MUST devolver la cotización vigente y requerir revisión explícita. Retry y carrera de insert MUST recuperar referencia y evidencia de la fila por su clave exacta, sin recalcular históricos ni aceptar cualquier constraint única como éxito. Históricos e intake legacy sin selección conservan NULL (Por confirmar), sin backfill. Véase [base-addons-activation](../base-addons-activation/spec.md).

#### Scenario
- GIVEN el cliente reintenta con la misma clave tras timeout
- WHEN el servidor recibe el segundo submit
- THEN devuelve confirmación equivalente, conserva una fila y no duplica observaciones

#### Scenario
- GIVEN submit exitoso y usuario que no elige WhatsApp
- WHEN finaliza el flujo
- THEN queda completa sin redirección; si lo elige, el enlace usa referencia y evidencia comercial persistidas, incluso en retry tras cambiar el catálogo

### Requirement: Internal Manual Handoff

El equipo MUST identificar, calificar y anotar solicitudes `new`. Solo una sesión `authenticated` cuyo `app_metadata.role = 'admin'` MAY leer o actualizar solicitudes mediante RLS; `anon` MUST NOT leer, actualizar ni borrar, y `authenticated` MUST NOT insertar ni borrar. Solo una operación interna autenticada MAY asociar `event_id` al iniciar producción; es trazable y no copia el brief a `draft_config`. El endpoint público MUST NOT grant editor access.

#### Scenario
- GIVEN una solicitud calificada
- WHEN el equipo inicia producción mediante el flujo interno
- THEN puede crear/asociar un `event` draft y `event_id`; la solicitud sigue siendo fuente comercial y el evento `draft → publish`

#### Scenario
- GIVEN una petición anónima que intenta enviar `event_id`, notas o una acción admin
- WHEN se procesa
- THEN se rechaza y no crea, lee ni modifica eventos

### Requirement: Operational Errors and Security Gate

Errores MUST producir respuesta genérica, identificador correlacionable y logging sin PII; MUST NOT afirmar éxito sin persistencia. La seguridad P1 del editor/admin (auth, autorización y RLS) queda fuera y es hard gate antes de PII o producción real.

#### Scenario
- GIVEN Supabase no disponible o una violación de constraint
- WHEN se envía una solicitud
- THEN responde error sin traceback/secretos, no ofrece WhatsApp y deja diagnóstico correlacionable

### Requirement: Bounded Operational Evidence

La observabilidad MUST registrar únicamente `requestId`, código estable, latencia y estado (`accepted`/`rejected`). El sistema MUST NOT registrar PII, IP, contacto, contenido del brief ni claves de idempotencia. Los fingerprints de rate limit MUST ser HMAC y sus filas MUST podarse tras un día.

### Requirement: Service Requests Remain Separate

`service_requests` MUST remain the intake record and `message` MUST NOT become the canonical project brief. `service_requests.message` is reference-only for sales; it MUST NOT be copied automatically into `project_briefs`. Public intake MUST NOT read or mutate projects, briefs, events, tasks, activity, or assets. Conversion to project is ADMIN-ONLY via `qualified → converted` with `project_id`.

#### Scenario: Public request stays isolated

- GIVEN an anonymous visitor submits a valid service request
- WHEN the request is persisted
- THEN no project brief, project, event, task, activity, or asset is created implicitly

#### Scenario: Qualified request converts atomically

- GIVEN a `qualified` service_request without `project_id`
- WHEN an admin reviews the prefilled design/addons and confirms with a valid event name and agreed payment threshold
- THEN the RPC creates customer→order→project(draft)→event(draft), links `project_id`, marks `converted` without grants/access; sufficient manual payment then permits administrative activation, and duplicates return the existing `project_id` without duplication

#### Scenario: Project creation does not consume a request implicitly

- GIVEN an admin uses the direct project flow
- WHEN event intake and the project brief are reviewed
- THEN the flow creates only Project, Event, ProjectBrief, and creation activity records with a required operational reason; it does not imply service-request conversion

## Acceptance

- [x] Tests unitarios cubren éxito, validación, abuso, retry, aislamiento, rate limit distribuido, fail-safe y observabilidad; `pnpm test`, lint, typecheck y build pasan. Integración/E2E quedan documentadas como no disponibles porque no están instaladas.
- [ ] Impacto: #9, #11–#15 follow-ups; #10 riesgo integración/E2E; #16 conserva landing/tokens/guards y cambia solo CTA.
- [ ] Alineado con ADR-0004 y relacionado con ADR-0001/0002/0003 y specs `public-landing`/`event-management`.

### Requirement: Minimal Commercial Request Operations

Admin MUST mostrar referencia, contacto, evento/fecha, estado, origen cuando exista y diseño/variante, extras y total originales desde `commercial_snapshot`. Históricos sin evidencia MUST indicar Por confirmar, sin reconstruir precios desde el catálogo. El cierre MUST precargar una única selección desde la evidencia guardada y conservar los campos internos legacy como fallback. Admin MAY corregir diseño/extras/precio antes de confirmar mediante los patrones actuales, con motivo requerido para ajustes del total y auditoría del pedido. Si la cotización histórica difiere del precio actual, MUST mostrar la diferencia y exigir el motivo para conservar el precio anterior.

`orders.total` sigue siendo el importe acordado; `orders.commercial_snapshot` documenta el cierre y `project_payments` es la fuente de pagos. Abrir proyecto da acceso al pedido, pagos y activación existentes. Calificar/confirmar es administrativo; submit no concede permisos. Pago insuficiente impide emisión, rotación y reapertura; anticipo/total suficiente permite activación idempotente, y correcciones de pago mantienen esos gates. Excepciones auditadas son operaciones internas, no ventas ni un camino público.
