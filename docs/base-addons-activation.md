# Invitación base, addons y activación privada — #235

Contrato decidido: [ADR 0024](adr/0024-base-addons-paid-private-onboarding.md) y [OpenSpec](../openspec/specs/base-addons-activation/spec.md). Sustituye las decisiones comerciales de #269 / ADR 0023. Una rama, un issue principal y un PR; no amplía el renderer.

## Recorrido y owners

`Catálogo → Configuración → Solicitud → Revisión → Acuerdo → Pago/anticipo → Activación → Onboarding privado → Producción`

| Owner | Responsabilidad | No acredita |
|---|---|---|
| Catálogo / `catalog_design_id` | Diseño comercial estable y variante existente | Configuración del renderer |
| `service_requests.requested_addons` | Intención junto a contacto, evento y notas | Contratación o permisos |
| `orders.confirmed_addons` | Alcance deliberado: NULL pendiente; `[]` base | Pago |
| `orders.total` | Precio acordado, separado de precios históricos de catálogo | Estimación automática |
| `orders.deposit_amount` | Umbral acordado; NULL exige total | Importe pagado |
| `project_payments` | Pagos manuales/comprobantes y estado; se suman sólo `confirmed` | Grants |
| `project_entitlement_grants` | Permisos efectivos explícitos | Soporte ejecutable del renderer |
| `project_onboarding_access` | Token privado, estado y revisión | Exención de pago |
| `events.form_answers` / `project_assets` | Hechos y assets canónicos una vez confirmado | Decisiones comerciales |
| `request_intakes` / `request_intake_assets` | Historial pendiente; promoción atómica | Acceso nuevo antes del pago |

La base contiene `hosts`, `dress_code`, `gifts`, `photos`, `logo`, `whatsappRsvp`; `photos` permite la principal. Música, galería, sobre y RSVP Novi usan los grants de ADR 0024. Novi sustituye WhatsApp. `giftRegistry` y otros permisos internos no se ofrecen públicamente. Countdown conserva su contrato estructural.

## Operaciones administrativas

1. Calificar la solicitud (`qualified`) y revisar contacto, diseño, hechos/archivos históricos.
2. Revisar el alcance inicial tomado de `requested_addons` y el diseño solicitado; se pueden modificar antes de confirmar, conservando la intención original. El catálogo compartido calcula el precio. “Ajustar precio” permite una excepción con motivo; pago completo, 50% o personalizado determina el umbral sin cambiar la activación. Véase [alcance administrativo y snapshot](admin-order-scope.md).
3. **Confirmar pedido**: `confirm_base_invitation_request` bloquea la solicitud y comprueba timestamps/revisión del intake. Crea jerarquía con pedido `draft`, solicitud `converted`, proyecto Shared Runtime y paquete/template NULL. Transfiere staging y vacía su owner en la misma transacción. No escribe grants/acceso.
4. Registrar/confirmar el pago mediante el owner existente. El umbral es anticipo o total. Los pagos corregidos/reembolsados dejan de sumar.
5. **Habilitar onboarding**: `activate_paid_onboarding` serializa en la fila del pedido. Comprueba aceptación, precio, alcance final, revisión comercial y pago; admite excepción de 10–500 caracteres con actor/fecha en actividad. Aplica sólo los addons finales, emite un acceso y deja pedido `deposit_paid`.
6. Repetir la misma revisión devuelve el acceso existente sin duplicar grants, token ni activación. Una revisión distinta obsoleta se rechaza. El enlace completo se entrega sólo al emitir/rotar; promoción legacy reutiliza su token ya conocido.
7. Emisión antigua está retirada. Triggers impiden que insertar, rotar o reabrir acceso eluda pago. Una excepción posterior se registra desde la sección de onboarding; las escrituras de excepción también se auditan en SQL.

Los cambios de pagos y activación comparten bloqueo del pedido, incluidas eliminaciones y correcciones. No se permite mover un pago a otro proyecto. El alcance de addons queda fijo tras emitir acceso: revisar una venta posterior requiere una operación comercial futura, no editar grants accidentalmente.

Cada lectura/escritura privada resuelve pago y grants en servidor. Compilación privada también exige readiness. La invitación publicada mantiene su documento aprobado: una corrección de pago no la modifica automáticamente. Guests RPC/RLS y escrituras administrativas comprueban Novi+gestión de invitados; operaciones privadas de invitados/organizadores comprueban además pago o preservación operativa legacy. El RSVP público conserva sus grants y no se altera por una corrección de pago. Organizadores independientes conservan su contrato.

## Onboarding y compatibilidad

Se mantienen Datos → Celebración → Contenido → Assets → Revisión. Música habilita canción; galería permite fotos adicionales; sobre no agrega preguntas; Novi sustituye la pregunta de WhatsApp por su configuración necesaria. Las operaciones vuelven a comprobar los grants, incluyendo uploads. La principal es única; consentimientos, cuotas, aislamiento y validación de MIME continúan vigentes.

No hay brief creativo en onboardings nuevos. Briefs, respuestas y templates legacy se conservan. Los enlaces de intake público muestran referencia/situación sin exponer datos privados; esperan confirmación y pago. Se retiran sus mutaciones y `claim_expired_request_intakes`, y el script de limpieza ya no borra objetos. Promover conserva paths y hechos, sin acceso hasta activar.

## Clasificación de referencias a paquetes

| Referencias | Destino |
|---|---|
| `entitlements.ts`, `project-access.ts`, `onboarding/capabilities.ts`, runtime/compiler | Base + grants; procedencia `base`; ninguna lectura de capabilities de paquetes |
| Correcciones del evento, formulario privado, assets, invitados/organizador | Acceso efectivo resuelto en servidor / guards SQL |
| `/request`, configuración, `RequestActions` | Sin paquetes; configuración única precargada y cierre administrativo auditado |
| `WizardShell`, `ReviewScreen`, `RequestedServices`, `wizardStore`, `CreateProjectForm` | Eliminados: selectores/stores y creación pública obsoletos |
| `create_client_project`, `create_direct_project`, `create_project_with_brief`, `create_project_draft`, conversiones antiguas | SQL histórico conservado, EXECUTE retirado de los roles de aplicación; acciones antiguas devuelven `LEGACY_FLOW_RETIRED` sin efectos |
| Validadores de payload antiguo y `wizard.ts` lector de draft | Compatibilidad técnica / rechazo de llamadas históricas; no creación ni autoridad de permisos |
| `projects.package_id`, `orders.package_id`, listado/detalle admin | Nullable; registros nuevos NULL, nombres/referencias históricas legibles |
| `service_requests.requested_package_id` | Historial legible; solicitudes nuevas NULL |
| Paquetes, junctions, templates, migraciones y ADR/OpenSpec antiguos | Historial conservado y marcado donde se sustituye; no fuente activa de autorización |

## Preservación: resultados y límite de verificación

Se probaron **fixtures locales ficticios**, creados antes de la migración final y contrastados después byte a byte en hechos, package/template y hash de acceso. Esto no es un snapshot de clientes reales.

| Caso de auditoría | Evidencia modelada | Resultado local |
|---|---|---|
| Catalina / Mary | Invitados existentes | `noviRsvp`, `guestManagement` internos; datos/acceso sin cambio |
| Sara / Kelly | Organizador vinculado | Mismos dos grants internos; datos/acceso sin cambio |
| Martha | Acceso preexistente, sin evidencia de addon | Preservado; ningún addon |
| Dos proyectos de prueba | Acceso preexistente, sin evidencia de addon | Preservados; ningún addon |
| `maria-jose` independiente | Organizador/evento sin proyecto | Acceso conservado sin inventar proyecto/grants/pagos |

Todos los siete conservan acceso marcado `onboarding_access_preexisting`; cero pagos fabricados. El backfill usa evidencia de invitados/cuentas, nunca pertenencia a paquetes. Un conflicto explícito WhatsApp + evidencia Novi aborta la migración para revisión humana.

**Producción: pendiente de verificar IDs/slugs, inventario y snapshot.** Vercel ocultó las variables sensibles al exportar el entorno; no hubo una conexión de lectura utilizable. No se aplicó ninguna migración ni se modificaron clientes, pagos, organizadores o deployments de producción.

## Runbook de despliegue revisable

1. Inventariar `supabase_migrations.schema_migrations` y columnas/tablas existentes. No asumir que producción está al nivel del checkout. El stack compartido local también tenía historial desalineado: se preservó y la validación se hizo en stacks aislados.
2. Obtener backup de esquema/datos, grants/ACL, packages/capabilities, jerarquías, hechos/assets, accesos y organizadores mediante una conexión administrativa de **lectura**. Guardarlo cifrado fuera de git; no publicar tokens, contactos o respuestas.
3. Ejecutar [preflight de sólo lectura](../scripts/sql/base-addons-production-preflight.sql), adaptado a las tablas presentes. Identificar los siete proyectos reales y `maria-jose`, revisar destinatarios exactos del predicado de backfill y conflictos RSVP. La lista real sigue por confirmar; nombres no son IDs de DB.
4. Revisar todas las migraciones pendientes, especialmente `20260915130000_xv_confirmation_packages.sql` (capabilities de paquetes), `20260930210138_standardized_production_onboarding.sql` y `20261001040336_unified_request_intake.sql`, antes de #235. No aplicar automáticamente toda la cola sin confirmar historial, efectos y datos del snapshot.
5. Ensayar el conjunto aprobado en staging con copia protegida. Comparar antes/después: identidad/template/package, hechos/assets/paths, tokens/estados/revisiones, pagos, organizadores; sólo cuatro pares de grants evidenciados (o diferencias humanas explícitamente revisadas). Revisar RLS/ACL, triggers y advisors.
6. Con revisión humana y ventana coordinada de despliegue, aplicar la secuencia aprobada y publicar la aplicación compatible. La migración retira APIs usadas por la versión anterior; no dejar una aplicación antigua atendiendo adquisición durante el cambio. Las invitaciones publicadas no se reescriben.
7. Verificar public request sin efectos extra, confirmación sin acceso, pago/activación, privado y invitados/organizadores; comparar el snapshot y métricas después. Deployment, CI y recorrido en el dominio público son comprobaciones separadas del build local.

### Rollback

No se borra historial ni se editan migraciones existentes. Mantener backup previo y preparar una migración correctiva revisada. Preservar `confirmed_addons`, excepciones/actividad, grants y accesos generados; no volver a inferir permisos de paquetes ni reactivar RPC antiguos que emiten acceso sin pago. El rollback de código requiere una versión compatible con las nuevas ACL o un modo de mantenimiento de adquisición. Si se decide revertir funciones/políticas, exportar antes sus definiciones/ACL y ensayar la corrección con los snapshots; nunca restaurar pagos ficticios ni convertir una solicitud en acceso para evitar el gate.

### Verificación local reproducible

Usar únicamente el stack local 553xx indicado en `.env.test.local`. Para SQL-backed tests, `NOVI_TEST_SUPABASE_WORKDIR` selecciona el mismo stack que su API; se rechaza discrepancia o host externo.

Para el backfill: crear un stack **aislado vacío** con las migraciones anteriores a #235 y puertos 553xx. Ejecutar `node scripts/verify-base-addons-backfill.mjs before LOCAL_WORKDIR /tmp/235-before.json`, aplicar sólo la nueva migración a ese stack, y ejecutar `node scripts/verify-base-addons-backfill.mjs after LOCAL_WORKDIR /tmp/235-before.json`. El script rechaza hosts externos y fixtures existentes. No resetear el stack compartido ni producción.

Resultados completos y capturas: [evidencia de validación](verification/235-base-addons.md).

## WhatsApp y operación mínima de solicitudes (#286)

Después de guardar la solicitud, la confirmación muestra referencia y cotización originales. «Continuar por WhatsApp» es el CTA principal opt-in y abre una pestaña sólo al pulsarlo. Comparte únicamente referencia, diseño/variante, nombres de extras y total/moneda guardados. Retry y carrera de inserción recuperan la misma evidencia; contacto, notas, assets y token permanecen fuera del mensaje.

La ficha admin muestra contacto, evento/fecha, estado y origen existente, junto al snapshot original. Sin snapshot indica **Por confirmar**. El pedido precarga diseño/extras desde esa evidencia y permite corregirlos antes de confirmar. Si cambió el precio del catálogo, se precarga el importe histórico en el ajuste existente y se exige motivo para conservarlo; el administrador puede elegir el precio actual. El pedido conserva el cierre ocurrido, sin una segunda selección pública editable. Desde «Abrir proyecto» se revisan pedido, pagos manuales y activación.

### Configuración del despliegue

El propietario configura `NEXT_PUBLIC_WHATSAPP_NUMBER=573244196436` (Colombia, código de país incluido). Verificar el destino comercial y desplegar una nueva versión tras cambiar la variable pública. **La configuración de producción queda a cargo del propietario; esta entrega no modifica Vercel.** Sin valor válido, el enlace se omite y la referencia/cotización siguen disponibles con seguimiento por el canal elegido. Esta condición no pierde la solicitud y debe quedar visible como requisito pendiente en la revisión del despliegue.

El número admite formato internacional con `+`, espacios o separadores; se normaliza a 8–15 dígitos sin cero inicial. Esta validación comprueba formato, no titularidad ni existencia de una cuenta de WhatsApp. Ninguna prueba envía mensajes reales.

No hay nueva tabla, migración, checkout, modelo de pagos ni cambio del onboarding. Pago/anticipo suficiente, activación manual idempotente y gates tras correcciones continúan en los contratos existentes.
