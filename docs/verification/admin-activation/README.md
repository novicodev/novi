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
