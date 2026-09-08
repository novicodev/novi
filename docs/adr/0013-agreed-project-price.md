# ADR-0013: Precio acordado por proyecto

**Status**: Accepted

**Date**: 2026-09-08

**Context**

`packages.price` es una sugerencia comercial mutable. Un proyecto ya creado necesita un precio final independiente, que puede estar pendiente de definición o ser deliberadamente gratuito. Hasta ahora algunos writers convertían la ausencia de precio en `0` o copiaban el precio del paquete, y la interfaz mostraba ese catálogo como si fuera el acuerdo.

**Decision**

- `orders.total` es la única fuente de verdad del precio final acordado del proyecto enlazado.
- `NULL` significa “por definir”; `0` significa un proyecto gratuito; un entero positivo es el valor acordado en COP. La base rechaza negativos.
- Los nuevos proyectos crean una orden con `total = NULL`. El paquete seleccionado no autoriza un precio: su precio queda solo como sugerencia de catálogo.
- Una orden pertenece a exactamente un proyecto (`projects.order_id` único), con preflight que falla si hay duplicados existentes en vez de adivinar una migración de datos.
- Solo una operación administrativa atómica puede cambiar el total. Registra `previous_total`, `new_total` y `currency` en `project_activity`; no registra datos personales ni secretos.
- Addons y descuentos se reflejan directamente en el total final. No se persiste todavía su desglose. `deposit_amount` y `orders.status` continúan como campos legacy fuera de este cambio.

**Consequences**

Las listas y el detalle muestran el precio de la orden, nunca `packages.price`, incluyendo el estado visible “Por definir”. No hay backfill ni migración alojada: cualquier dato real incompatible detiene el preflight para revisión humana.
