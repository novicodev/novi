# #320 — Auditoría del flujo comercial y consistencia de pedidos

Fecha: 2026-11-03. Base: `origin/main` actualizado por fetch,
`feb5abd5f07f41fe1eaf34c725999c5b8cbdc6de` (commit 2026-11-03 12:10:12 -05:00).
Revisión de diagnóstico; no cambia comportamiento, precios, permisos ni datos.
Rama aislada: `codex/320-commercial-audit`. El checkout original contiene trabajo
ajeno que se conserva. No se consultaron bases alojadas ni secretos.

## Resultado

Se confirman tres riesgos P1 en los contratos ejecutables. No se identificó un
P0 en esta revisión; eso no certifica ausencia de defectos. La aritmética y la
separación solicitud/pedido/permisos tienen defensas explícitas; la brecha principal
es aceptar una intención y un cierre comercial más amplios que la entrega disponible.
No hay evidencia de ventas reales afectadas: no se consultaron clientes.

## Fuentes y cambios aún abiertos

- Autoridad: [ADR 0024](../../adr/0024-base-addons-paid-private-onboarding.md) y
  `openspec/specs/base-addons-activation/spec.md`; ADR 0031 para producción versionada.
  Las specs antiguas de paquetes y jerarquía remiten expresamente al contrato nuevo:
  no se interpreta su copy de Premium como permisos efectivos.
- PR abiertos consultados: #312 (Countdown), #318 (Primera Comunión), #326
  (seguridad), #327 (mantenibilidad), #328 (onboarding). Ninguno integra una
  matriz comercial general de disponibilidad de addons por release.
- #318 incorpora Luz al onboarding/compiler/settings y amplía el tipo de evento;
  mantiene `requestEnabled=false` y no habilita música, galería ni sobre.
  Su funcionalidad no se atribuye a main. #312 tampoco entrega esos addons.
- #278 ya registra diseños sin receta y exige no confundir demo `ready` con
  entrega productiva. #171, #178 y #163 siguen abiertos para música, galería y
  sobre; #172 está cerrado para RSVP Novi. No abrir duplicados de esos trabajos.
- #102 sigue abierto, pero #103–#111 están cerrados según consulta individual de
  los nueve issues y estado del código/tests: precio acordado, pagos manuales,
  comprobantes, resumen y correcciones existen. Los checkboxes del epic no son
  prueba de que falte toda la implementación.

## Mapa de actores, estados y fuentes de verdad

| Paso / actor | Transición y autoridad | Evidencia de implementación |
| --- | --- | --- |
| Visitante: landing, catálogo, configuración | Selecciona familia/variante/addons; solo intención | `CommercialLanding.tsx`, `portfolio/catalog.ts`, `commercial/configuration.ts`, `ConfigureInvitation.tsx` |
| Visitante: solicitud | `new`; no customer/order/project/grants/token | `actions/service-requests.ts:submitServiceRequest`, `validation/service-request.ts` |
| Contacto opcional | Click WhatsApp con referencia y snapshot guardado; no mensaje enviado ni pago | `commercial/requestHandoff.ts`, `app/request/RequestSuccess.tsx` |
| Admin: CRM | `new → contacted → qualified`; estados CRM también son editables por admin | `actions/service-request-admin.ts`, `admin/requests/RequestActions.tsx` |
| Admin: cierre | `qualified → converted`; customer → order → project → event, atómico, sin token/grants | `convertServiceRequest`, migración `20261020220212_readable_event_slugs.sql` |
| Admin: pago | Pago manual `confirmed`, comprobante privado; correcciones auditadas, revisión e idempotencia | `actions/manual-payments.ts`, `payments/*`, migraciones de pagos |
| Admin: activación | Pago suficiente o excepción auditada → grants finales y acceso privado | `activate_paid_onboarding`, `onboarding_commercial_ready`, `guard_onboarding_payment` en `20261001231457_base_addons_admin_activation.sql` |
| Cliente / operador | Acceso actual, captura, settings exactos, generar → preview → aprobar → publicar | `actions/project-onboarding.ts`, `runtime/actions.ts`, `productionSettings.ts` |

| Dato | Fuente de verdad / límite |
| --- | --- |
| Precio público | `commercial/pricing.ts`: 59.900 COP base; `addons.ts`: 9.900 música, 14.900 galería, 19.900 sobre, 29.900 gestión |
| Cotización histórica | `service_requests.commercial_snapshot`, inmutable; reintentos recuperan el original, no recalculan |
| Total acordado | `orders.total`; snapshot del cierre documenta el acuerdo inicial, no sustituye posteriores ajustes auditados del total |
| Anticipo exigido | `orders.deposit_amount`; NULL exige total; full/half/custom en `commercial/order.ts` |
| Dinero registrado | Solo pagos `confirmed` de `project_payments`; resumen derivado en `calculateProjectPaymentSummary.ts` |
| Permisos | Base + `project_entitlement_grants`; requested addons, packages y snapshots no conceden acceso |
| Tipo / diseño / variante | `service_requests.event_type`, familia y variante cotizadas; `projects.catalog_design_id` fija familia; `production_settings` confirma variante/release. Variante histórica no autoriza producción |
| Entrega | Soporte exacto de release + payload + entitlement + fuentes válidas; un componente en Kit no basta |
| Publicación | Snapshot público aprobado y predicado del evento; estado CRM/proyecto/pago no publica por sí mismo |

No hay dos planes de autorización Base/Gestión: el contrato vigente es base más
addon `novi-rsvp`, que concede Novi RSVP y gestión y sustituye WhatsApp. La landing
describe esa sustitución y el resolver excluye canales contradictorios.

## Hallazgos comprobados

### COM-01 — P1: se cotizan y confirman addons que la release no ejecuta

**Evidencia:** `ConfigureInvitation.tsx:36` y `RequestActions.tsx:133` muestran
`COMMERCIAL_ADDONS` completos. `commercial/quote.ts:buildRequestQuote` y
`commercial/order.ts:OrderScopeSchema/buildOrderSnapshot` validan IDs/precios pero
no cruzan soporte del diseño. Los manifests de Rosa (`v1/manifest.ts:19`) y XV
(`v1/manifest.ts:11`) no incluyen music/gallery/envelope-motion.

**Reproducción:** `reproduction.test.ts` cotiza y construye cierre de XV + música
por 69.800 COP; `compileXvRomantico` rechaza `UNSUPPORTED_LAYOUT_CAPABILITY` en
`v1/compile.ts:26`. Rosa con grant de música compila sin `capabilities.music`:
el resolver canónico solo proyecta payloads ejecutables, sin devolver error por
ese grant adicional. Los tests existentes de Rosa documentan esa omisión.
Se comprueba la incompatibilidad en funciones reales; no se registró un pedido
ni un pago en BD durante esta reproducción.

**Impacto:** promesa comercial que llega a bloqueo de producción o entrega sin
el extra. La revisión humana permite corregir el cierre, pero el mismo cierre
ofrece esos extras y no impide confirmarlos. Los gates runtime protegen la
publicación, no la promesa previa al pago.

**Corrección mínima propuesta:** restringir configuración/cotización/cierre a
addons ejecutables por diseño/release con el contrato vigente; mantener precios
y snapshots históricos. Mientras no estén entregados, no aceptar esos extras
para esas recetas. No implementar aquí música/galería/sobre ni ampliar el Kit.
**Responsables por dominio:** Comercial + Templates; disponibilidad comercial
primero, implementación futura en #171/#178/#163. Prioridad 1.

### COM-02 — P1: diseños solicitables y confirmables quedan en receta pendiente

**Evidencia:** `portfolio/catalog.ts:availablePortfolioDemos` expone cinco demos
ready: Jardín verde, Vino editorial, Cielo de ensueño, Rosa ceremonial y Cielo
floral. `RequestActions.tsx:129` usa esa lista para cerrar pedidos.
`productionSettings.ts:30–35` solo resuelve Rosa y XV romántico; el resto devuelve
`pending`. `readConfiguration` permite Jardín y `buildOrderSnapshot` acepta su
cierre de 59.900 COP. Reproducción incluida.

**Impacto:** cuatro de esas cinco familias ready carecen de receta operativa en
main. Un pedido puede confirmarse y avanzar al pago antes de descubrir el
bloqueo. No implica que sus demos estén rotas ni que sea lícito usar Shared como
fallback: el bloqueo es deliberado y #278 ya lo exige.

**Corrección mínima propuesta:** expresar el estado de entrega en el recorrido
comercial y en el cierre; impedir que una receta pendiente se confirme como
entrega disponible. La decisión sobre seguir captando consultas para diseños
pendientes requiere propietario de producto; no se cambia catálogo en esta
auditoría. Reusar la autoridad existente, sin segundo lifecycle.
**Responsables:** Comercial/Producto + Producción. Prioridad 2; seguimiento en
#278 y correctivo acotado del gate comercial, sin duplicar adaptación de diseños.

### COM-03 — P1: disponibilidad y compatibilidad de evento se aplican en navegación, no en el contrato servidor

**Evidencia:** `commercial/configuration.ts:9` bloquea `requestEnabled=false`;
`validation/service-request.ts:59–87` verifica pareja familia/variante pero no
`requestEnabled` ni pertenencia de `eventType` a `requestEventTypes`.
`submitServiceRequest` usa ese schema, recalcula quote y llega al insert
(`actions/service-requests.ts:135–192`) sin otra comprobación de elegibilidad.
`OrderScopeSchema` acepta todas las familias del enum sin validar evento.
`RequestForm.tsx` ofrece los cuatro tipos aunque la familia sea solo XV.

**Reproducción:** Luz no tiene configuración navegable, pero schema y quote
aceptan Luz/Arco con `eventType=xv`; el cierre también la admite. XV romántico
con `eventType=boda` supera el schema con su quote correcto. Ambos casos están
en el fixture. No se ha probado el transporte HTTP ni persistido estos casos
en Postgres; la conclusión de alcance es sobre validación y trayectoria de
código hasta la persistencia. No se afirma que concedan acceso privado.

**Impacto:** la restricción comercial puede eludirse llamando la acción; el
cliente también puede crear una selección incoherente desde el propio formulario.
Resultado probable: calificación/retrabajo o cierre que no corresponde a una
vertical soportada. #318 conserva Luz fuera de venta y no resuelve por sí solo
este gate general.

**Corrección mínima propuesta:** validar elegibilidad y pareja diseño/evento
en servidor y reflejarla en formulario/cierre, preservando explícitamente el
intake legacy sin selección que el contrato aún soporta. Reintentos de filas
históricas deben conservar la evidencia original. **Responsables:** Comercial
+ Onboarding. Prioridad 3; coordinar con #313 y #321.

## Casos negativos y defensas verificadas por lectura

| Caso | Resultado / cobertura existente |
| --- | --- |
| Diseño desconocido o variante ajena | Enum y refinamiento rechazan; `validation/service-request.test.ts` |
| Campos parciales, consentimiento falso, fecha imposible, markup | Zod rechaza; contacto mínimo sin fecha/mensaje es válido por contrato |
| Addon desconocido o repetido | Allowlist/deduplicación; no confundir esto con soporte por release (COM-01) |
| Precio cambia antes del submit | `matchesReviewedQuote` exige igualdad completa y devuelve `QUOTE_REVIEW_REQUIRED` sin insertar |
| Retry tras cambio de catálogo / carrera de insert | Recuperación por hash exacto y snapshot persistido; otra unique violation no prueba éxito |
| Conversión repetida / revisión obsoleta | RPC bloquea fila de request; comparación de alcance/snapshot/revisión; no duplica jerarquía |
| Conversión parcial | Una transacción SQL crea jerarquía y promueve intake; un error revierte el conjunto |
| Pago insuficiente / refund / rotación o reapertura | Predicado comercial y trigger sobre acceso; las correcciones serializan en order |
| Anon / no admin | Gate previo a service-role en cierre/pagos; grants SQL solo service_role y autorización RPC; suite `commercial-private` |
| Gestión vs WhatsApp | Resolver sustituye WhatsApp base; dependencia guestManagement → noviRsvp; grants contradictorios fallan cerrados |
| Medición de conversión | `capture_analytics_evidence` congela OrderConverted al cruzar umbral con paid > 0; crear solicitud o click no equivale a Purchase |

Revisados `tests/integration/base-addons-activation.test.ts` (conversión repetida,
activación concurrente, reembolsos, permisos), `manual-payment-registration`,
`project-payments`, `payment-privacy` y `commercial-analytics` (parciales,
replays, separación de cotizado/acordado/cobrado y sink fallido). Su existencia
no equivale a haberlos ejecutado en esta auditoría.

## Validación ejecutada y cobertura ausente

- `pnpm install --frozen-lockfile --offline`: correcto, pnpm 11.22.0; lockfile intacto.
- `pnpm lint`: correcto, 0 errores y 13 advertencias existentes.
- `pnpm typecheck`: correcto.
- `pnpm test`: 197 archivos / 1.550 tests correctos en base auditada.
- `pnpm build`: correcto; sin credenciales alojadas copiadas al worktree.
- `pnpm exec vitest run --config docs/audits/issue-320/vitest.config.ts`: cinco
  reproducciones diagnósticas. Las aserciones describen defectos actuales;
  al corregirlos deben sustituirse por regresiones que exijan rechazo temprano.
  Config separada: no añade expectativas de defectos a la suite habitual.
- Lint del directorio nuevo, typecheck final y `git diff --check`: verificados.

No se ejecutaron integración local, E2E ni inspección visual de navegador. No se
modifican SQL, RLS, runtime ni journeys; esas pruebas quedan como cobertura
pendiente del diagnóstico de persistencia/HTTP y de cada correctivo. No se ha
certificado producción ni la prevalencia real de los riesgos.

Tests críticos propuestos, sin ventas reales: fixtures sintéticos aislados en
stack local 127.0.0.1:553xx con `.env.test.local` y seed admin; matriz
familia/evento/addon con rechazo antes de insertar; cierre con receta pendiente
sin jerarquía nueva; quote revisado seguido de cambio de precio; doble
confirmación concurrente con una sola order; pago parcial→umbral→refund y
reapertura/rotación bloqueadas; E2E solicitud→revisión→pago→activación→release
compatible. Mantener evidencia de que snapshot original y publicada anterior
no cambian. Los dominios indicados son responsables propuestos, no asignaciones
personales. Abrir correctivos tras aceptación, sin modificar los issues de
implementación ya existentes ni cerrar automáticamente el epic #319.

## Actualización del correctivo #336

La evidencia anterior describe la revisión auditada, no el comportamiento actual.
`reproduction.test.ts` ejecuta ahora las regresiones seguras de COM-01 para no
conservar expectativas que exigen vender extras incompatibles. Véase
[matriz, contrato y validación #336](../../qa/issue-336/README.md).
COM-02/COM-03 siguen registrados como unidades U05/U06 independientes.
