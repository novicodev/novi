# ADR 0034: Destino explícito y capacidades entregables al cierre (#336)

- Estado: autorizado por el propietario, 2026-11-06; implementación local, sin despliegue.
- Amplía ADR 0024 y coordina la identidad de release con ADR 0032 / #278.

## Inspección y decisión

El catálogo no identifica destino operativo. `OrderScopeSchema` y el snapshot v1
no fijan variante, destino ni release; `confirm_base_invitation_request` crea
siempre el registro administrativo shared-runtime. `production_settings` ya
representa una release exacta pero se confirma después del pago. No existe un
contrato persistido de disponibilidad de extras para una entrega Astro.

El cierre requiere variante y destino explícitos, sin defaults ni inferencias
desde familia, demoKind, readiness o ausencia de receta. El snapshot inmutable
existente incorpora `variant` y `delivery`, manteniendo versión/precios/pago.
Históricos sin esos campos permanecen originales, con destino Por confirmar.

Para Novi, `delivery.release` fija la release exacta de una receta existente;
su manifest debe corresponder a diseño/variante y ejecutar todos los extras.
No se crea registry: la resolución reutiliza productionSettings y manifests.
No se crean production_settings durante el cierre: #278 sigue confirmando media
y presets después del pago, y exige coincidencia con la identidad del pedido.

Para Astro, el administrador debe confirmar expresamente la disponibilidad de
los extras seleccionados y registrar evidencia operativa revisada, ligada al
diseño, variante y lista exacta de extras en el mismo snapshot. Es una
atestación humana auditada, no una detección automática de soporte ni un permiso
para ejecutar Novi. Cambiar la selección obliga a revisar la confirmación.
Sin evidencia no hay cierre con extras. Astro base conserva su operación.

La solicitud pública conserva la intención del cliente: permite los addons del
catálogo comercial aunque no exista una receta React compatible. La cotización
usa los precios canónicos y avisa que la disponibilidad final está sujeta a
confirmación administrativa. No garantiza entrega, concede grants ni crea accesos.
No introduce nuevos estados, tablas ni sistemas de cotización.

Solo el pedido confirmado constituye el compromiso comercial: Novi exige soporte
efectivo en la release exacta; Astro exige la atestación administrativa anterior.
No se retiran silenciosamente extras de una URL, cotización guardada o acuerdo.
Un retry público recupera primero su evidencia original.

El registro administrativo de proyecto y sus operaciones comerciales/pago no
cambian de lifecycle. `project_mode` no se reinterpreta como destino de entrega.
Un snapshot con destino Astro bloquea ajustes/generación/publicación Novi. No se
crean despliegues, renderers ni contratos React para entregas Astro.

## Persistencia y compatibilidad

La transacción existente comprueba destino y coherencia antes de crear jerarquía;
la replay branch conserva snapshot/referencia originales antes del gate nuevo.
No se concede autorización desde intención o snapshot: activación, pago y grants
persistidos mantienen sus reglas. La UI muestra históricos tal como se guardaron.
No hay backfill, cambio de precios, recalculo de históricos ni modificación de datos alojados.

## Reversión y límites

Retirar la UI nueva conservando el gate servidor/DB; no reabrir un cierre sin
destino o incompatible. No eliminar la evidencia persistida. La migración es
append-only y requiere revisión humana antes de producción. Una automatización
de disponibilidad/entrega Astro o un catálogo operativo de proveedores queda
fuera de #336 y requiere otro issue; la atestación aquí no promete esa operación.

## Elegibilidad vigente de diseño y evento (#338)

Las operaciones comerciales nuevas usan `requestEnabled`, `requestEventTypes`
y la pertenencia de variante del catálogo público. Ausencia de `requestEnabled`
conserva habilitación; `false` o una lista de eventos vacía rechazan la selección.
Esta política no acredita soporte productivo ni decide captación pending (#278).
Luz continúa deshabilitada y una entrega Astro elegible no exige receta React.

La solicitud pública valida estructura y recupera primero la clave de reintento
existente. Solo una solicitud nueva aplica la elegibilidad vigente antes de
cotizar, consumir límite o insertar. El schema compartido de formulario aplica
la misma política y ofrece únicamente eventos permitidos para el diseño.

Un cierre nuevo comprueba el evento persistido de la solicitud y, si existe,
el del intake revisado antes de llamar a la transacción service-only. No acepta
un evento enviado por el navegador ni concede permisos desde snapshots. La
revisión de solicitud/intake que comprueba la transacción preserva este límite
ante cambios concurrentes. La política permanece en el catálogo TypeScript;
no se duplica una matriz de eventos en SQL ni se amplían permisos de la RPC.

Un reintento público conserva referencia y snapshot originales, incluso NULL;
un replay de pedido ya cerrado conserva su comparación histórica y transacción.
Ninguno autoriza un cierre nuevo incompatible. El intake sin selección sigue
sin diseño/precios inventados. No hay migración, backfill ni cambios alojados.

Reversión: retirar el filtrado de formulario si fuera necesario conservando
`designEligibilityError` y sus gates en submit/cierre; conservar la recuperación
histórica previa al gate y los snapshots originales.

## Simplificación autorizada de producción manual Astro (2026-11-11)

Esta decisión sustituye la exigencia de atestación escrita para nuevos pedidos
Astro: confirmar el pedido es la aceptación administrativa explícita del alcance.
Astro admite todos los addons comerciales válidos, sin receta React, checkbox ni
`availabilityEvidence` adicional. El destino y el diseño siguen siendo explícitos.
La UI conserva la variante del cliente; si no hay variante acordada no selecciona
una por defecto. El nuevo snapshot guarda `variant: null`; una variante
proporcionada debe pertenecer a la familia. Novi conserva variante obligatoria,
release exacta y addons ejecutables, sin fallback.

`OrderScopeInputSchema` admite variante opcional/nullable; `OrderScopeSchema`
resuelve el requisito según destino mediante la política compartida. La action
mantiene los gates de diseño/evento del #338 antes del cierre nuevo. Un replay
con variante NULL explícita solo coincide con ausencia de variante; el replay
legacy que omite el campo conserva su contrato. La evidencia histórica opcional
sigue aceptada y los snapshots continúan inmutables, sin backfill.

La migración aditiva `20261111224346` reemplaza únicamente
`novi_private.deliverable_order_scope`. La migración desplegada `20261107000734`,
la RPC de confirmación, los triggers de producción/preservación, los precios,
pagos, activación y grants no cambian. Se inspeccionaron consumidores de snapshot
en workspace, runtime, settings SQL, pagos y replay: usan acceso opcional a
variante; Astro sigue bloqueado antes de entrar a producción Novi. El workspace
distingue `variant: null` (sin variante acordada) de histórico ausente (por confirmar).

Despliegue: migración revisada primero, app después; el helper previo rechaza
nuevos cierres Astro con extras sin evidencia. Esta entrega solo valida local.
Reversión: volver a la UI previa y restaurar el cuerpo anterior del helper para
operaciones nuevas mediante otra migración revisada, preservando snapshots,
replays y guards existentes. Nunca rellenar variantes ni borrar evidencias.

## Destino propuesto desde la receta (2026-12-29)

El propietario aprobó sobre una muestra que la revisión del pedido proponga dónde
se arma cada diseño. Sustituye, solo para la pantalla, «sin defaults ni inferencias
desde ausencia de receta»: si la selección tiene una receta registrada propone Novi;
si no la tiene, producción manual. El administrador ve el destino antes de confirmar
y puede cambiarlo. Una variante solo se asume cuando el diseño tiene una.

El contrato no cambia: `delivery` y `variant` viajan explícitos, el servidor y la base
los validan igual y un extra que la release no ejecuta sigue sin poder cerrarse en Novi.
Un extra pedido que Novi no puede entregar no se retira solo: la pantalla exige decidir
entre quitarlo o armar el pedido a mano.
