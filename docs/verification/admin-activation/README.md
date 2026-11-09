# Pago, formulario y acceso de invitados (#301)

El workspace muestra importes vigentes y la siguiente acción en Resumen y Pagos. La activación sigue siendo explícita y usa los controles existentes; registrar o corregir pagos no emite enlaces ni grants. El acceso contratado de invitados permanece visible antes de activarse, y las credenciales nuevas requieren autorización efectiva.

Se conservan ADR 0024 y `openspec/specs/base-addons-activation/spec.md`. No hay migraciones, tablas, permisos, dependencias ni cambios del renderer. Los datos y capturas son ficticios, sobre `origin/main` `06b8f2d`.

## Evidencia

- `getProjectActivationEvidence` consulta el pedido, la solicitud vinculada y los RPC existentes `onboarding_commercial_ready` y `private_guest_management_allowed`. Los errores se muestran como estado por confirmar; no acreditan ausencia de acceso ni importe cero.
- El umbral es `deposit_amount ?? total`; el faltante y el saldo total se muestran por separado. Los pagos confirmados provienen del resumen canónico de pagos. NULL sigue siendo desconocido.
- La emisión/rotación muestra el enlace completo en memoria. La recarga exige usar el enlace previamente guardado o rotarlo con confirmación de invalidación. Una revisión posterior oculta un enlace emitido para una revisión anterior.
- El portal comprueba autorización antes de listar y guardar invitados, además de las RLS existentes. Una denegación no parece una lista vacía; un fallo de lectura no inventa su causa. Los organizadores independientes siguen usando su contrato existente.

## Validación local

Stack aislado `/tmp/novi-301-stack`, proyecto `novi301`, API `127.0.0.1:55381`. Credenciales exclusivamente de `.env.test.local`; admin preparado con `pnpm seed:admin`. Los stacks preexistentes `novi` y `novi72` no se modificaron ni detuvieron.

| Comando | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores, 13 advertencias preexistentes |
| `pnpm typecheck` | Correcto |
| `pnpm test:e2e e2e/admin-activation.spec.ts e2e/organizer-experience.spec.ts e2e/request-whatsapp-handoff.spec.ts --workers=1 --retries=0` | Build de producción correcto; 13 recorridos correctos |
| `pnpm test --maxWorkers=2` | 207 archivos, 1.678 pruebas correctas |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-301-stack pnpm test:integration tests/integration/base-addons-activation.test.ts tests/integration/organizer-accounts-rls.test.ts tests/integration/organizer-metadata.test.ts tests/integration/project-payments.test.ts` | 4 archivos, 25 pruebas correctas |

El recorrido existente desde solicitud descarta explícitamente el aviso de publicidad antes de enviar; no se alteró ese aviso. Una primera ejecución detectó su superposición en móvil y el selector ambiguo de alertas del test nuevo; ambas pruebas se corrigieron y la ejecución final pasó sin retries.

Las pruebas unitarias cubren total NULL/cero, umbrales completo/50%/personalizado, pago insuficiente/suficiente/sobrepago, error, pedido cancelado, alcance pendiente, gate no satisfecho, acceso histórico y excepción. Integración comprueba permisos, grants, revisión obsoleta, doble activación, corrección y compatibilidad histórica.

Capturas: [móvil con acceso](ready-390.png), [escritorio con acceso](ready-1440.png), [móvil tras corrección](activation-390.png), [escritorio tras corrección](activation-1440.png). Inspeccionadas visualmente a 390/1440; sin overflow horizontal en los recorridos de navegador. La validación usa Chromium en Linux; no acredita Safari/iOS físico.

## Reversión

La unidad administrativa comprende `ActivationProgressCard`, `activationProgress`, lectura de evidencia y sus consumidores en workspace/formulario/organizador/listado. Su reversión devuelve la presentación anterior conservando pagos, tokens y grants existentes. La unidad del portal comprende el preflight de listado/escritura, `guestAccessError` y sus regresiones; puede revertirse independientemente y conserva las RLS. No requiere rollback de base de datos. CI remoto y publicación pendientes de entrega; producción no modificada. A petición del usuario, la app en `127.0.0.1:3000` y el stack `novi301` se dejan activos para revisión.

Entrega: el propietario eligió un único PR con excepción de tamaño. Los commits separan la lectura/navegación administrativa de los errores de acceso del portal; ambos pertenecen exclusivamente a #301.

## Correcciones de revisión del PR #347

Los dos hallazgos se reprodujeron antes de modificar producción: tres pruebas del componente fallaban por acciones habilitadas sin condición confirmada; el E2E a 390 px fallaba porque el enlace emitido seguía visible después del reembolso y de un `router.refresh()` real. La suite previa de activación pasó sus 11 casos antes del ajuste. El trigger existente `guard_onboarding_payment` ya protege rotación y reapertura, y permite revocación; no se cambió el servidor.

`OnboardingAccessSection.tsx` ahora usa exclusivamente `evidence.ready === true` y ausencia de error de lectura para ofrecer rotación/reapertura y compartir el enlace. El bloqueo comercial conocido se distingue de la consulta sin confirmar. Las confirmaciones abiertas también se deshabilitan si cambia la evidencia, y los avisos de enlace listo/copiado dejan de mostrarse cuando el enlace no puede compartirse. Revocación y excepción auditada conservan sus condiciones anteriores; un histórico con readiness canónico válido no necesita evidencia comercial moderna para rotar o reabrir.

El E2E conserva un marcador en `window` y el borrador del textarea para demostrar que el rechazo de una rotación seguida de `router.refresh()` no recargó el documento ni remontó el formulario. Comprueba ocultación del enlace y WhatsApp, confirmación de rotación deshabilitada, revocación disponible y hashes/revisiones/grants sin cambios. La excepción auditada restaura el mismo enlace emitido en memoria; restaurar el pago de un acceso revocado no lo reactiva ni emite credenciales. No se persisten tokens ni se revocan por una actualización visual.

| Comando de esta revisión | Resultado |
| --- | --- |
| `pnpm exec vitest run 'src/app/(admin)/admin/projects/[id]/OnboardingAccessSection.test.tsx'` | RED: 3 fallidas y 1 histórica correcta; GREEN: 4 correctas |
| `pnpm test --maxWorkers=2` | 208 archivos, 1.682 pruebas correctas |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-301-stack pnpm test:integration tests/integration/base-addons-activation.test.ts tests/integration/organizer-accounts-rls.test.ts tests/integration/organizer-metadata.test.ts` | 3 archivos, 19 pruebas correctas; incluye reapertura/rotación rechazadas, revocación segura y restauración sin mutación de tokens/grants |
| `pnpm test:e2e e2e/admin-activation.spec.ts e2e/organizer-experience.spec.ts --workers=1 --retries=0` | Build correcto; 11 recorridos correctos, sin retries |
| `pnpm test:e2e e2e/admin-activation.spec.ts --workers=1 --retries=0` | Build final correcto; 2 recorridos focalizados correctos tras el ajuste visual de deshabilitado |
| `pnpm lint` | 0 errores; 13 advertencias preexistentes |
| `pnpm typecheck` | Correcto |

Las capturas de bloqueo `activation-390.png` y `activation-1440.png` se actualizan con los controles deshabilitados y el enlace oculto. Se reutilizó el stack `novi301` ya activo, sin iniciar ni detener stacks. La app local se reinicia con el build actualizado y se deja activa a petición del propietario. El servidor sigue siendo la autoridad si hay una corrección concurrente entre la lectura y una acción; no se añade polling ni sincronización automática. CI y previews del nuevo commit se verifican por separado.
