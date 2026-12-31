# Revisión administrativa del alcance del pedido

Decisión solicitada por el propietario el 2026-10-02. Ajusta la revisión comercial de ADR 0024: la selección solicitada inicia el formulario; no exige reconstrucción ni un checkbox adicional. No cambia activación, onboarding, grants, pagos ni publicación.

## Pantalla y owners

Diseño aprobado por el propietario el 2026-12-29. Todo se revisa en `/admin/requests/[id]`:

- **Encabezado:** contacto, evento, fecha, su mensaje y un enlace para escribirle.
- **Pedido (`OrderForm.tsx`):** nombre y dirección del evento, diseño, extras y pago para empezar. Diseño, versión, extras y destino llegan propuestos desde la solicitud; solo el nombre del evento se escribe siempre. Los extras que la selección no puede entregar se nombran aparte; si el cliente pidió uno, hay que decidir entre quitarlo o armar a mano.
- **Resumen:** líneas, total una sola vez, ajuste con motivo y lo que se cobra para empezar. En el celular el botón queda fijo abajo. El botón nunca se apaga en silencio: al pulsarlo dice qué falta y lleva al campo.
- **Pedido confirmado (`OrderConfirmed.tsx`):** el paso que sigue. Con pago para empezar, abre Pagos; sin pago, habilita el formulario ahí mismo y ofrece el enlace, que Novi muestra completo una sola vez.
- **Notas y datos de la solicitud:** evidencia original, estado y nota interna, con sus acciones de siempre. Las notas son explícitas, no autosave.
- `src/lib/commercial/orderDraft.ts`: reglas puras de la revisión (destino propuesto, extras entregables, importes, qué falta). Arma la entrada de `convertServiceRequest`; el servidor la valida de nuevo.
- `src/lib/commercial/addons.ts`: IDs, nombres comerciales, descripciones, precios y moneda de los extras; admin usa `name`, preserva el `label` legacy para consumidores existentes.
- `src/lib/commercial/pricing.ts`: `baseInvitation` e `invitationSelectionPrice`, compartidos con el configurador público. Todos los diseños son el mismo producto base; el precio general es $59.900 COP y las Invitaciones en movimiento (`collection` en `portfolio/catalog.ts`) parten de $79.900 COP desde el 2026-12-27, por decisión del propietario. Los extras cuestan igual en todos.
- `src/lib/commercial/order.ts`: Zod compartido, cálculo del umbral y construcción del snapshot. No crea otra lista ni tabla de precios.

## Confirmación

`convertServiceRequest` verifica admin, valida IDs y nombre, reconstruye precios en servidor y llama al RPC `confirm_base_invitation_request`. No acepta un `calculatedTotal`, precios de líneas ni un snapshot enviados por el navegador. Sólo admite el total excepcional acompañado de motivo.

La misma transacción bloquea solicitud/intake, valida su revisión, crea customer/order/project/event y snapshot, preserva staging, marca la solicitud `converted` y audita. No crea grants ni acceso. `service_requests.catalog_design_id/requested_addons` conservan lo solicitado; `projects.catalog_design_id/orders.confirmed_addons` conservan lo confirmado.

Una solicitud nueva o contactada se califica al confirmar (`qualifyServiceRequest`), solo si nadie la cambió desde que se leyó; el RPC sigue exigiendo `qualified` y la revisión exacta. Se confirma con nombre recortado de 2–100 caracteres, diseño del dominio, IDs únicos válidos, total entero COP entre 0 y 9.999.999.999.999 y condiciones de pago válidas. Un ajuste distinto del cálculo exige motivo de 3–500 caracteres. No requiere addons. Pending, referencia inmediata de envío y estado confirmado bloquean clicks repetidos; el RPC conserva idempotencia y rechaza alcance/snapshot/revisión distintos.

## Snapshot inmutable

`orders.total` sigue siendo el precio acordado que consumen pagos/activación. `orders.commercial_snapshot` guarda evidencia separada, por ejemplo:

```json
{
  "version": 1,
  "design": { "id": "cielo-floral", "name": "Cielo floral" },
  "base": { "id": "base-invitation", "name": "Invitación base", "price": 59900, "currency": "COP" },
  "basePrice": 59900,
  "addons": [
    { "id": "animated-envelope", "name": "Sobre animado", "price": 19900, "currency": "COP" },
    { "id": "novi-rsvp", "name": "Gestión de invitados", "price": 29900, "currency": "COP" }
  ],
  "calculatedTotal": 109700,
  "agreedTotal": 99900,
  "adjustmentReason": "Convenio comercial",
  "currency": "COP",
  "payment": { "mode": "half", "amount": 49950 }
}
```

Sin ajuste, `agreedTotal=calculatedTotal` y `adjustmentReason=null`. Un trigger impide reescribir o borrar snapshots confirmados; cambiar el catálogo no actualiza pedidos. Los pedidos previos conservan snapshot NULL porque no conocemos su desglose. Las operaciones preexistentes que revisan posteriormente `orders.total` no reescriben la evidencia original.

## Pago para iniciar

`full` exige el total acordado; `half` usa `ceil(agreedTotal/2)`; `custom` admite un entero entre cero y el total. «Sin pago» en la pantalla es `custom` con cero. Se persisten modo/importe en el snapshot y el mismo importe en `orders.deposit_amount`. La regla legacy NULL→total permanece para pedidos históricos. El cálculo se concentra en `paymentToStart`, de modo que retirar anticipos después no exige cambiar catálogo ni scope.

## Migración y despliegue

`20261002054742_admin_order_commercial_snapshot.sql` añade una columna nullable y un trigger; reemplaza la firma del RPC con `p_commercial_snapshot`. El trigger de transferencia sólo rellena un diseño final NULL y conserva cualquier selección final ya establecida. RLS y acceso a orders continúan admin-only; el RPC usa SECURITY INVOKER y sólo service_role puede ejecutarlo, después del gate de la acción.

Requiere revisión humana y despliegue coordinado de migración/aplicación: una aplicación anterior no envía snapshot y una base anterior no reconoce el parámetro. Inventariar migraciones y exportar definiciones/ACL antes de desplegar, conforme al runbook de #235. Esta implementación sólo ensaya la base local aislada.

Rollback: conservar columna y snapshots; preparar una migración correctiva revisada que restaure la firma compatible y sus ACL desde el backup. No borrar evidencia, no reconstruir precios históricos desde el catálogo ni reactivar conversiones que emiten acceso sin pago. Ensayar corrección y versión de aplicación juntas en staging antes de producción.

## Verificación local

Stack aislado: `/tmp/novi-order-validation`, API `127.0.0.1:55381`, DB `127.0.0.1:55382`. Se aplicó el historial en una base nueva y se ensayaron las definiciones finales del RPC/trigger; ningún stack compartido ni producción fue modificado.

| Comando | Resultado |
|---|---|
| `pnpm lint` | 0 errores; 13 warnings preexistentes, fuera de los archivos afectados |
| `pnpm typecheck` | Correcto |
| `pnpm test` | 156 archivos; 1.243 tests correctos |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-order-validation pnpm test:integration tests/integration/order-snapshot.test.ts tests/integration/base-addons-activation.test.ts tests/integration/request-intake.test.ts tests/integration/production-onboarding.test.ts` | 4 archivos; 23 tests correctos |
| `pnpm test:e2e e2e/admin-order-scope.spec.ts` | Build de producción (`pnpm build`) y 2 recorridos correctos, 390/1440 px |
| `git diff --check` | Correcto |

SQL: rollback sin jerarquía parcial, doble confirmación concurrente, snapshot/total/umbral coherentes, evidencia inmutable y permisos anon/no-admin. Browser: solicitud preseleccionada, pedido base válido, cambio de diseño, monto personalizado inválido/válido, ajuste con motivo, 50%, guardado real de nota, validación de nombre, doble click, snapshot persistido, sin errores JS ni overflow horizontal.

Capturas inspeccionadas: [móvil](verification/admin-order-scope/admin-scope-390.png), [escritorio](verification/admin-order-scope/admin-scope-1440.png), [ajuste móvil](verification/admin-order-scope/admin-adjusted-390.png), [ajuste escritorio](verification/admin-order-scope/admin-adjusted-1440.png). Datos ficticios locales. CI, publicación y migración de producción no ejecutados.

## Continuidad en Pagos (#276, 2026-10-05)

La pestaña Pagos muestra la modalidad guardada en `commercial_snapshot.payment.mode` y el umbral vigente de `orders.deposit_amount`. No reconstruye la modalidad desde el porcentaje: pedidos históricos sin snapshot muestran únicamente “Pago para iniciar” si tienen importe.

Registrar un anticipo sugiere el importe para iniciar menos los pagos confirmados, con mínimo cero. Si ya se cubrió el umbral, no propone otro pago. La sugerencia se puede editar y nunca registra un pago automáticamente; comprobante, validación y confirmación manual siguen siendo obligatorios. Una edición manual se conserva al cambiar de concepto.

Validación en `.worktrees/payment-option`:

- `pnpm lint`: correcto, 13 warnings preexistentes.
- `pnpm typecheck`: correcto.
- `pnpm test`: 157 archivos, 1.249 pruebas correctas; incluye modalidades completo/50%/personalizado, legacy, umbral actualizado y anticipo cubierto.
- `pnpm build`: correcto.
- `pnpm test:e2e e2e/payments-journey.spec.ts --workers=1 --retries=0`: 1 recorrido correcto sobre stack local `127.0.0.1:55381`, con persistencia tras recarga, monto sugerido, edición manual, registro/corrección y comprobante privado.
- `git diff --check`: correcto.

Capturas revisadas: [móvil](verification/payment-option/payment-390.png) y [escritorio](verification/payment-option/payment-1440.png). Muestran un importe editado de $45.000 frente al anticipo acordado de $50.000. Sin migraciones ni cambios de producción.
