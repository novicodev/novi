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
