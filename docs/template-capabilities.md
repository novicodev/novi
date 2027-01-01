# Capacidades de templates

Inventario de código y contratos inspeccionados para #181, sobre #297 y #299.
El manifest de cada release es la fuente técnica de capabilities ejecutables;
este documento describe alcance, datos y límites, sin otro registro de ejecución.
Un componente del Kit, una preferencia del brief o un addon vendido no son prueba
de que una release lo compile y publique.

## Releases actuales

| Template / release | Secciones informativas | Funcionalidades ejecutables | Kit compartido / infraestructura | Datos y límites |
| --- | --- | --- | --- | --- |
| `vino-editorial@1` | Moño rosa, bienvenida, fecha, retrato opcional, ceremonia y recepción, transporte, vestuario, colores, nota, regalos y cierre | Contador, personalización, WhatsApp o RSVP Novi con gestión de invitados | Receta XV, Countdown, NoviRsvp, helper WhatsApp | Solo XV, America/Bogota, una foto consentida. [Manifest](../src/invitations/templates/vino-editorial/v1/manifest.ts) |
| `hilo-azul@1` | Portada con foto en azul, mensaje, fecha, ceremonia y recepción, transporte, galería opcional, vestuario, colores, regalos, indicaciones y cierre; cada sección se dibuja con las respuestas | Contador, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta XV, Countdown, NoviRsvp, helper WhatsApp, `PhotoGallery`, `InvitationMusic` | Solo XV, America/Bogota, una foto de portada consentida; galería de 1 a 8 fotos. Sin sobre animado ni mapa real: el bordado es ilustrativo y el botón abre Google Maps. [Manifest](../src/invitations/templates/hilo-azul/v1/manifest.ts) |
| `rosa-ceremonial@1` | Portada; bienvenida/hosts/mensaje aprobado opcionales; fecha; recepción y ceremonia opcional; lugar y enlace Maps permitido; vestuario, colores reservados, regalos y recomendaciones; cierre | Countdown y RSVP WhatsApp con teléfono/payload válidos. RSVP Novi con grants noviRsvp + guestManagement; estado y cupos request-scoped mediante RPC existentes (#172) | `useCountdown`, helper WhatsApp; RuntimeFacts/compiler canónico, narrativa y detalles; media scoped, lifecycle y loader comunes | Solo XV / America/Bogota; 1–2 momentos cerrados; máximo 1 hero consentido; sin transporte estructurado. Settings confirmados de Tul floral; presets históricos fijados. [Manifest](../src/invitations/templates/rosa-ceremonial/v1/manifest.ts) |
| `xv-romantico@1` | Portada floral; bienvenida opcional; fecha monumental; retrato opcional; celebración/ceremonia; transporte organizado opcional; vestuario, regalos, colores/notas en pausas independientes; despedida | Countdown y RSVP WhatsApp. RSVP Novi exclusivo con noviRsvp + guestManagement; identificación, cupos y estado request-scoped (#172) | `useCountdown`, `Reveal`, helper WhatsApp; schemas de contenido/assets/capabilities, compiler canónico, narrativa/detalles y mismo lifecycle | Solo XV / America/Bogota; 1–2 momentos; máximo 1 fotografía consentida. Transporte requiere nombre del encuentro, Maps https validado y fecha/hora de salida; dirección escrita e instrucciones opcionales. Arte/fuentes fijados; sin editor. Familia nueva confirmada; demo comercial permanece `preparing` hasta revisión. [Manifest](../src/invitations/templates/xv-romantico/v1/manifest.ts) |
| `vitral@1` | Portada con foto opcional, mensaje, cuenta regresiva, fecha y horas, ceremonia opcional, recepción y mapa ilustrado, transporte, galería opcional, vestuario, colores reservados, regalos, indicaciones y confirmación | Countdown, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta XV, motor de escenas (`kit/scenes`), WhatsAppReply, NoviRsvp, `PhotoGallery`, `InvitationMusic` | Solo XV / America/Bogota; una foto de portada consentida; galería de 1 a 8 fotos. Sin sobre animado. [Manifest](../src/invitations/templates/vitral/v1/manifest.ts) |
| `jardin-de-papel@1` | Portada con foto opcional, mensaje, cuenta regresiva, fecha y horas, ceremonia opcional, recepción y mapa ilustrado, transporte, galería opcional, vestuario, colores reservados, regalos, indicaciones y confirmación | Countdown, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta XV, motor de escenas (`kit/scenes`), WhatsAppReply, NoviRsvp, `PhotoGallery`, `InvitationMusic` | Solo XV / America/Bogota; una foto de portada consentida; galería de 1 a 8 fotos. Sin sobre animado. [Manifest](../src/invitations/templates/jardin-de-papel/v1/manifest.ts) |
| `dalia-coral@1` | Portada con foto opcional, mensaje, cuenta regresiva, fecha y horas, ceremonia opcional, recepción y mapa ilustrado, transporte, galería opcional, vestuario, colores reservados, regalos, indicaciones y confirmación | Countdown, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta XV, motor de escenas (`kit/scenes`), WhatsAppReply, NoviRsvp, `PhotoGallery`, `InvitationMusic` | Solo XV / America/Bogota; una foto de portada consentida; galería de 1 a 8 fotos. Sin sobre animado. [Manifest](../src/invitations/templates/dalia-coral/v1/manifest.ts) |
| `noche-encantada@1` | Portada con foto opcional, mensaje, cuenta regresiva, fecha y horas, ceremonia opcional, recepción con mapa, transporte, galería opcional, vestuario, colores reservados, regalos, indicaciones y confirmación | Countdown, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta XV, motor de escenas (`kit/scenes`), WhatsAppReply, NoviRsvp, `PhotoGallery`, `InvitationMusic` | Solo XV / America/Bogota; una foto de portada consentida; galería de 1 a 8 fotos. Sin sobre animado. [Manifest](../src/invitations/templates/noche-encantada/v1/manifest.ts) |
| `olivo@1` | Portada, mensaje y quienes invitan con foto opcional, historia, fecha y cuenta regresiva, ceremonia religiosa o civil opcional, recepción, galería opcional, vestuario y colores reservados, regalos o lista, niños e indicaciones, y confirmación | Countdown, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta de bodas (`weddingRecipe`, sobre la de XV), motor de escenas (`kit/scenes`), WhatsAppReply, NoviRsvp, `PhotoGallery`, `InvitationMusic` | Solo boda / America/Bogota; una foto consentida; galería de 1 a 8 fotos. Sin sobre animado ni transporte. Demo pública y N°16 del catálogo. [Manifest](../src/invitations/templates/olivo/v1/manifest.ts) |
| `azahar@1` | Portada, mensaje y quienes invitan con foto opcional o iniciales, historia, hasta tres figuras de la pareja con su frase, galería opcional, fecha y cuenta regresiva, ceremonia religiosa o civil opcional, recepción, vestuario y colores reservados, regalos o lista, niños e indicaciones, y confirmación | Countdown, personalización, WhatsApp o RSVP Novi con gestión de invitados; música y galería si se contratan | Receta de bodas (`weddingRecipe`), motor de escenas (`kit/scenes`), WhatsAppReply, NoviRsvp, `PhotoGallery`, `InvitationMusic`, figuras del formulario (`lib/onboarding/storyFigures`) | Solo boda / America/Bogota; una foto consentida; galería de 1 a 8 fotos; WebGL2, y sin él queda la página que se lee. Sin sobre animado ni transporte. Demo pública y N°18 del catálogo. [Manifest](../src/invitations/templates/azahar/v1/manifest.ts) |
| `shared-runtime@1` | Hero/narrativa; fecha y momentos; lugar/mapa seguro; vestuario/regalos/notas; cierre, según su composición cerrada histórica | Countdown, WhatsApp y personalización cuando gates/payload/layout coinciden | Primitivas y helpers del Kit; renderer `SectionFrame`/`CompositionPlan` propio de Shared; runtime común | Brief registrado requerido para el adapter histórico; El renderer histórico sí monta `Gallery` con assets de ese rol, pero no tiene un gate comercial completo por capability: es soporte parcial, no addon entregable. Sin transporte. Aún no tiene manifest independiente: sus reglas técnicas viven en compiler, schema, capabilities y catálogo de layouts. No se amplía su composición para diseños nuevos. |

Todas las releases con recipe de producción cierran con la firma «Hecha con novi»
(`kit/signature`), que lleva al catálogo. La activa la marca
`capabilities.noviSignature` del documento: el primer borrador la trae, los
siguientes conservan lo que tenía el guardado y el panel Diseño la pone o la quita.
Un documento sin la marca, como los publicados antes de que existiera, no la muestra.

Con gestión de invitados, el enlace personal (`?invitacion=`) nombra en la portada a
quien lo recibe: «Querida Laura», «Para Laura y Andrés», «Querida familia Pérez» o,
sin tratamiento, «Para Tía Mónica» (`lib/guest-rsvp/addressee.ts`). Lo activa
`capabilities.noviRsvp.payload.greeting`, que el compilador pone siempre; las
publicadas antes no lo tienen y no cambian hasta que se generan y publican otra vez.
El nombre nunca entra en el documento, el título, la descripción ni la imagen al
compartir, y el enlace personal pide a los buscadores que no lo guarden.
En las plantillas con escenas, la respuesta guardada en Novi también las mueve
(`facts.noviScene`), y con WhatsApp se ve primero la escena y después se abre el chat.

Las secciones de fecha, vestuario, regalos e instrucciones son contenido. Un enlace
de Maps navega a un destino validado: no promete mapa embebido ni transporte como
servicio de reserva. Un sobre decorativo estático no activa `envelope-motion`.
WhatsApp abre una intención de mensaje; no acredita envío ni almacena RSVP.

## Producción, onboarding y entitlements

`projects.catalog_design_id` y el `orders.commercial_snapshot` confirmado son
la autoridad comercial. La solicitud es intención, no autorización. Onboarding
`catalog-production-v1` recoge facts y fotografía consentida sin brief creativo
obligatorio para Rosa/XV romántico. Corrección usa los mismos IDs/schemas.
El filtro compartido de definiciones oculta transporte por defecto, incluidos los
wizards legacy y la captura sin diseño confirmado. Solo el contexto comercial
verificado de `xv-romantico` lo habilita en producción y corrección administrativa;
los IDs permanecen en el registro bruto y en los schemas de compatibilidad.
Las respuestas históricas sin transporte siguen válidas; la rama desactivada
no revive datos viejos. El template omite transporte ausente; si está activado e
incompleto, captura y compilación fallan con error explícito.

El panel fija identidad/defaults de release, confirma la variante y permite solo
hero autorizado/foco. El manifest limita lo ejecutable. Generar, aprobar y publicar
revalidan alcance, fuentes y CAS; las recipes Rosa/XV romántico bloquean servicios
contratados que no ejecutan. Se conserva la omisión histórica de capabilities sin
payload al leer/compilar snapshots antiguos de Shared; no se reinterpretan.

RSVP Novi/gestión se integra en ambas recipes mediante #172. El addon activa los
grants existentes; la release compila un marcador público sin datos privados. El
Kit consulta y persiste por token+slug con los RPC existentes. WhatsApp se conserva
como canal base y los grants contradictorios fallan cerrados. Ver [contrato y QA](qa/issue-172/README.md).

La segunda recipe requiere la migración aditiva de #181 después de las dos de
#299. Cambiar el frontend sin ese esquema no habilita el diseño en DB. Preview es
privada; publicación copia media a paths opacos y conserva el documento aprobado.
Editar invalida aprobación/draft sin reemplazar el snapshot público vigente.

## Existente parcial y siguiente trabajo

| Necesidad | Qué se puede reutilizar | Qué falta para release ejecutable | Prioridad propuesta |
| --- | --- | --- | --- |
| RSVP interno [#172](https://github.com/novicodev/novi/issues/172) | RPC/servicios `guest-rsvp`, token+slug, organizador y vista `legacy/.../NoviRsvp`; `GuestProvider`, sanitización y formato | Integrado en Rosa/XV: marcador opcional estricto v1, UI y hook del Kit con RPC existentes, cupos/estado por token+slug y gates exclusivos. Sin tokens/PII en snapshots | Ejecutable en Rosa/XV; Shared y legacy conservan sus contratos |
| Galería [#178](https://github.com/novicodev/novi/issues/178) | Assets con intent/order, consentimiento y copia pública; `kit/primitives/Gallery` ya montado por Shared cuando hay media | Resuelto en la receta XV: extra contratado, contrato por release, copia liviana y visor con teclado y gestos (`kit/gallery`). Pendiente en Shared: gate comercial explícito; lightbox actual solo cierra con Escape/click: faltan focus trap/return, navegación y touch verificados | Siguiente necesidad visual; empezar con un consumidor y un layout |
| Música [#171](https://github.com/novicodev/novi/issues/171) | `useMusicPlayback` usado por Editorial, control opt-in sin autoplay; primitiva `Music` | Resuelto en la receta XV con el archivo que clasifica el operador (`kit/music`). Para las demás: archivo de audio con licencia/consentimiento y publicación segura, MIME/payload/versionado, cleanup y fallback; URL/preferencia heredada no autoriza audio | Según pedido con audio autorizado |
| Sobre animado [#163](https://github.com/novicodev/novi/issues/163) | Reveal y soporte reduced-motion; no se encontró una apertura de sobre reutilizable vigente | Apertura accesible y no bloqueante, contrato de capability, estado y fallback sin JS; composición local con consumidor real | Después; el caso actual no necesita una pantalla de entrada |

Basic/Editorial siguen en `invitations/legacy` con consumidores reales y contratos
publicados propios. Sus vistas de galería, RSVP y música son evidencia aprovechable,
no soporte automático de estas features en Rosa, Shared o XV romántico. RSVP Novi es la excepción implementada en #172; música y galería las ejecutan solo las plantillas de la receta XV (`templates/xvRecipe`), y el sobre animado sigue pendiente.

Decisión/diseño: [#181](qa/issue-181/decision.md). Pruebas y límites:
[QA](qa/issue-181/README.md). No se crean epic, plugins ni framework documental.
