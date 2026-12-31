# Onboarding para producción desde catálogo

## Decisión y alcance

Los proyectos nuevos continúan en Shared Runtime con `projects.template_id = NULL`.
La selección comercial del catálogo identifica el diseño acordado; el cliente no
elige variantes, paletas, tipografías, composición ni decoraciones durante el intake.

Flujo de XV y de boda: **Datos → Celebración → Mensaje → Invitados → Fotos → Revisión**. Los
demás eventos conservan **Datos → Celebración → Contenido → Fotos → Revisión** (Primera
Comunión, sin Fotos). «Mensaje» usa el ID `xv-content` del antiguo paso único, así que
quien se quedó ahí retoma en ese punto; «Invitados» es `xv-guests`.
Se reutilizan `SectionScreen`, `AnswerField`, validadores declarativos, uploads,
checkpoints con revisión optimista y los componentes/estilos de onboarding.

## Auditoría y cambio mínimo

Antes, la selección del catálogo sólo sobrevivía como texto en `service_requests.message`.
No existía un owner estructurado alternativo en pedidos/proyectos. `projects` es el
owner de la selección confirmada, asociado al pedido por su `order_id`; añadir el
mismo campo a `orders` duplicaría información. `service_requests.catalog_design_id`
captura la intención anterior al pedido y se transfiere al proyecto dentro de la
conversión atómica. Ambos valores quedan fijados tras su primera asignación.

El ID es el slug permanente del item disponible del catálogo, independiente de su
nombre visible. Cambiar el label no cambia la selección. No reutilizar ni renombrar
un slug para otro diseño; si se retira un item, el onboarding conserva y muestra su ID.
Los conceptos antiguos de familia/variante quedan compatibles; esta iteración no
crea ni configura variantes. Tampoco infiere IDs de mensajes históricos.

La captura nueva usa una vista de los IDs de respuesta existentes:

- XV: nombre y fecha; ceremonia opcional y recepción con lugares, direcciones,
  horarios y Maps independientes; anfitriones, mensaje, vestimenta, regalos e
  indicaciones; música/RSVP cuando aplican; fotos; revisión editable.
- Consolidación del mensaje en `xvWelcome`, registrado como texto exacto con los
  marcadores de compatibilidad existentes. No se pregunta cómo redactarlo.
- Música contratada: pedir canción/artista/enlace directamente; no volver a vender
  el addon con otra pregunta. El campo refleja intención, no audio ejecutable.
- Se retiran del flujo nuevo la dirección creativa, sensaciones, preferencias de
  color/tipografía, referencias estéticas, notas creativas y preguntas duplicadas.
- Los colores reservados para invitados permanecen: son dress code factual, no
  una paleta de la invitación.
- Boda: nombres de los dos y fecha; `ceremonyType` (religiosa, civil o solo recepción) abre
  los datos de la ceremonia (`ceremony*`). La recepción usa los IDs de siempre (`location`,
  `address`, `time`, `mapsUrl`), así que las bodas anteriores conservan sus respuestas.
  Suma historia, niños y lista de regalos con enlace. Lo que comparte con XV lleva el mismo
  nombre sin el prefijo `xv` (`rsvpPhone`, `giftDetails`, `reservedColors`…).
- `runtimeFacts` entrega una boda con la misma forma que unos XV: ceremonia y recepción,
  mapas, vestuario, regalos y confirmación por WhatsApp. Lo propio de una boda va en
  `facts.wedding`; ninguna plantilla admite bodas todavía, y la primera decidirá cómo
  mostrarlo. Itinerario, hospedaje y padrinos esperan a ese diseño.
- Los demás tipos conservan sus IDs y su único lugar.

Fecha/nombre y datos de recepción son obligatorios para XV; los datos de ceremonia
lo son cuando se confirma que habrá ceremonia. Maps sigue siendo opcional y solo
acepta enlaces de Google Maps, también los cortos del celular (`src/lib/forms/maps.ts`, la
misma regla del compilador y de la configuración publicada). El WhatsApp de confirmaciones
exige indicativo y completa el +57 de los celulares colombianos (`src/lib/forms/phone.ts`);
los pedidos anteriores sin indicativo se corrigen al volver a generar la invitación. La revisión detecta faltantes, muestra fechas legibles, permite editar por
sección y bloquea finalización ante datos obligatorios ausentes o diseño no asignado.

## Lo que la clienta no debe perder

- Si falta un dato, la pantalla lleva a esa pregunta y pone el cursor en ella.
- Lo escrito sin guardar queda en el dispositivo (`src/lib/onboarding/section-draft.ts`),
  por sección y para una sola revisión del servidor: si otra persona guardó después, esa
  copia se descarta. Se borra al guardar el paso o al enviar el formulario.
- «Editar» desde la revisión abre un solo paso y vuelve directo a ella.
- La revisión muestra nombres de opciones, fechas largas y hora de 12 horas.

Los títulos, grupos y textos de cada paso son datos de la definición (`FormSection.title`,
`description` y `groups`): otro evento los usa sin tocar las pantallas. El marco visual
común (solicitud, configuración y formulario privado) es `components/onboarding/FormShell`.

## Owners canónicos

| Dato | Owner | Relación con producción/runtime |
| --- | --- | --- |
| Selección comercial | `projects.catalog_design_id` | Identifica el diseño acordado; no es `DesignConfig` ni entra en el compiler como configuración visual |
| Hechos y contenido del cliente | `events.form_answers` | Corrección/transforms existentes → columnas del evento, `RuntimeFacts` y `ContentConfig` derivados |
| Dirección/configuración visual interna | Contratos existentes de `project_briefs` y `DesignConfig` | El cliente nuevo no debe rellenarlos ni validarlos para finalizar; no se fabrica un brief por defecto |
| Paquete base | `projects.package_id → packages.capabilities` | Se clasifica con `resolveCommercialAccess` |
| Addons/grants confirmados | `project_entitlement_grants` | Persistencia privada de `ProjectEntitlementGrant` ya existente; se combina con el paquete en el mismo resolver |
| `CapabilityConfig` | Compiler/runtime existentes | Derivada: entitlement no equivale a payload ejecutable ni aprobación de publicación |
| Fotos autorizadas | `project_assets` y bucket existente | `purpose`, consentimiento, `asset_intent`, descripción y orden de galería existentes |

El resolver ya aceptaba grants pero no existía una tabla ni otro owner persistido
para ellos. La nueva tabla no introduce capabilities: usa el catálogo cerrado
existente. Sólo el administrador registra servicios adicionales contratados al
convertir; el formulario del cliente no otorga accesos. Onboarding, corrección
administrativa y compilación leen el mismo acceso efectivo para no perder campos
habilitados por addons. Conflictos comerciales o errores de lectura fallan cerrados.

Foto principal y galería usan roles semánticos existentes, sin preguntar recorte,
composición ni tratamiento visual. Galería sólo aparece con entitlement `gallery`.
Los uploads conservan consentimiento, descripción, tipos/tamaños, contención por
proyecto, máximo existente de cinco archivos y singleton de foto principal.
Cada foto se guarda al elegirla. El permiso se pide una vez y Novi escribe la
descripción a partir del nombre de la persona (`src/lib/onboarding/photos.ts`).
Los originales quedan en `project-assets`. Al publicar, la foto principal y las de
la galería salen en una copia WebP más liviana y sin los datos de la cámara
(`src/invitations/runtime/lightPhoto.ts`); lo ya publicado no cambia hasta que se
publica otra vez.
"Cambiar foto" guarda primero la nueva y luego intercambia ambas en una sola
sentencia (`promoteHeroAsset`): si algo falla, la anterior sigue siendo la principal.
Las fotos pueden entregarse después: el catálogo actual no declara requisitos
obligatorios de fotografía por item, y no se inventa ese contrato.
Los archivos históricos siguen visibles; no se reclasifican automáticamente.

## Compatibilidad y migración

Migración: `20260930210138_standardized_production_onboarding.sql`.

- Los proyectos existentes reciben `onboarding_flow = legacy` y conservan su flujo,
  brief, respuestas y reanudación. Los nuevos reciben `catalog-production-v1`.
- La conversión desde solicitud transfiere el diseño y grants en una transacción,
  conserva la idempotencia y crea el proyecto Shared Runtime.
- En proyectos creados directamente por admin, el diseño se confirma una vez antes
  de emitir el enlace privado. Un primer onboarding emitido para un proyecto Shared
  Runtime anterior también usa el flujo nuevo; sus briefs históricos se conservan.
  Los enlaces históricos existentes mantienen su contrato, incluso al reabrirlos.
- Se corrige una incompatibilidad previa: el RPC Shared Runtime insertaba un
  `events.template` nulo mientras la columna aún era `NOT NULL`. El nuevo trigger
  permite omitirlo exclusivamente en eventos de proyectos Shared Runtime.
- Tabla de grants con RLS y permisos sólo para `service_role`; nuevos RPCs también
  son privados. No se amplían políticas públicas ni la publicación.
- La migración se verificó exclusivamente en el stack local `127.0.0.1:553xx`.
  No se aplicó en producción. El código debe desplegarse después de la migración.

Rollback operativo: revertir primero el código; exportar IDs/grants nuevos antes
de retirar schema. Eliminar los nuevos RPCs/triggers/functions y tabla de grants,
después los campos `catalog_design_id` y `onboarding_flow`. Restaurar `NOT NULL` de
`events.template` sólo si ya no hay eventos Shared Runtime nulos; nunca inventar
templates ni borrar proyectos para satisfacer la restricción. No hay down automático
destructivo. Los datos históricos no necesitan migración inversa.

## Fuera de esta iteración

Se mantienen las validaciones y aprobación/publicación del runtime. Finalizar intake
no publica ni garantiza assets/payloads ejecutables. La referencia comercial no se
convierte automáticamente en un brief, `DesignConfig` o release: producción utiliza
las herramientas internas existentes para materializar el diseño fijo acordado.
La automatización catálogo → configuración visual requiere otro contrato explícito;
esta entrega no rediseña el compiler ni pide decisiones visuales al cliente.

No se implementan variantes, editor visual, nuevos addons, ampliación del catálogo,
reclasificación histórica ni cambios en los deployments originales.

## Verificación

- `pnpm lint`: sin errores; warnings previos del repositorio.
- `pnpm typecheck`: pasa.
- `pnpm test`: 152 archivos / 1252 tests pasan.
- `pnpm build`: pasa; también se recompila dentro de E2E con credenciales locales.
- `pnpm test:integration tests/integration/production-onboarding.test.ts tests/integration/onboarding-branching.test.ts`: 10 tests pasan. Incluye owners, grants, RLS/RPC privados, primer enlace de proyectos anteriores, checkpoints, revisión optimista, uploads/consentimiento y finalización sin brief.
- `pnpm test:e2e e2e/production-onboarding.spec.ts`: recorrido completo a 390 y
  1440 px, reanudación, ceremonia/recepción separadas, fields de addons y revisión.
- `supabase db advisors --local --type security --level error --fail-on error`:
  sin errores de seguridad.
- Suite completa de integración: 163 tests pasan / 6 fallan en fixtures/contratos
  anteriores (precio, nombre de actividad, permisos de RPC antiguo, seed comercial,
  asset singleton existente, disponibilidad de template). Los mismos seis fallos se
  reprodujeron en `origin/main` limpio sobre el mismo stack local; no se alteraron
  esos fixtures ni se relajaron sus checks.

Las capturas reproducibles se generan en `test-results/production-onboarding-*`.
Las capturas de revisión de esta entrega están en
[`docs/screenshots/production-onboarding`](screenshots/production-onboarding).

Followup: [#269 — flujo público unificado](https://github.com/novicodev/novi/issues/269).
Unirá catálogo, contacto, servicios solicitados e intake sin convertir la solicitud
en compra automática ni depender de completar Shared Runtime. La producción seguirá
siendo posible en Astro; los entitlements se confirman administrativamente.
