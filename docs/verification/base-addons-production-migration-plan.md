# Plan revisable de migraciones de producción

Revisión del 1 de octubre de 2026 (Bogotá), para el flujo solicitud → revisión → pago → onboarding privado de ADR 0024. **No se aplicaron migraciones en producción.**

## Hallazgos verificados

- Historial remoto aplicado hasta `20260911232126`: 55 versiones. La rama actual contiene diez pendientes.
- Se recuperaron las 55 migraciones aplicadas en un directorio privado de preparación, incluidas las dos versiones históricas ausentes del repo. Sin reparar ni modificar el historial remoto.
- `service_requests` carece de `catalog_design_id`, `requested_package_id` y `requested_addons`, que el insert actual requiere. Logs del dominio público registraron `PERSISTENCE_ERROR` en dos envíos recientes.
- Preflight real: siete proyectos, todos con template existente y un acceso de onboarding; depósitos NULL, sin pagos confirmados. Cuatro proyectos tienen invitados u organizadores: el backfill dará exclusivamente `noviRsvp` y `guestManagement` a esos cuatro. Los otros tres conservarán acceso sin recibir addons. No hay tabla de grants previa, por lo que no hay un grant WhatsApp explícito que colisione con ese backfill.
- Dos eventos publicados, ninguno con `published_runtime`. La secuencia debe conservar sus snapshots y la ruta legacy.
- El organizador independiente conserva su estado actual, incluso si está revocado; no se activa acceso como parte de esta operación.
- `supabase backups list` devolvió `backups: []` y `pitr_enabled: false`. Esto no acredita que exista un respaldo restaurable: antes de aplicar hay que obtener uno, verificarlo y protegerlo fuera de git.

La consulta de preflight no exportó contactos, tokens ni respuestas privadas. Datos operativos detallados y SQL remoto histórico permanecen fuera de git.

## Secuencia propuesta: nueve migraciones

| Orden | Migración | Efecto principal |
| --- | --- | --- |
| 1 | `20260918015559_runtime_public_assets.sql` | Bucket de copias públicas del runtime y política de lectura. |
| 2 | `20260924204609_shared_runtime_project_mode.sql` | Modo de proyecto explícito; los existentes quedan legacy; firmas RPC compatibles con shared runtime. |
| 3 | `20260924220609_semantic_asset_intent.sql` | Metadata semántica de assets y sus restricciones. |
| 4 | `20260924221425_harden_semantic_asset_intent.sql` | Corrección de restricciones ante valores NULL. |
| 5 | `20260925043554_invitation_config_lifecycle.sql` | Identidad de draft, aprobación e invalidación; conserva snapshot publicado. |
| 6 | `20260925184324_canonical_shared_runtime_public_route.sql` | Discriminador de pipeline en la vista pública y grants de columna. |
| 7 | `20260930210138_standardized_production_onboarding.sql` | IDs comerciales, flujo privado y grants explícitos. Añade `catalog_design_id`. |
| 8 | `20261001040336_unified_request_intake.sql` | Añade `requested_package_id` y `requested_addons`; crea contratos históricos que requiere la migración siguiente. |
| 9 | `20261001231457_base_addons_admin_activation.sql` | Retira emisión de acceso previo al pago, confirma alcance, activa acceso pagado y preserva casos históricos por evidencia. |

**Excluir `20260915130000_xv_confirmation_packages.sql`.** Reescribe nombres, features, capacidades y asociaciones de paquetes históricos; no es necesaria para esta secuencia. Sus dos RPC de invitados se crean/reemplazan en la migración final. Omitirla mantiene los paquetes actuales y evita introducir la política comercial sustituida por ADR 0024. El ensayo sin esa migración pasó. Su disposición definitiva en el historial necesita una decisión independiente: permanecerá pendiente, sin marcarla artificialmente como aplicada; futuros pushes no deben incluirla por accidente.

Aplicar sólo las dos migraciones de columnas sin sus dependencias ni la retirada final de APIs dejaría contratos de administración/onboarding desalineados con la aplicación actual. El despliegue debe terminar en el contrato completo, sin operaciones administrativas mientras se aplican versiones intermedias.

## Evidencia de preparación

Directorio privado de preparación: `/tmp/novi-migration-review/deploy`. Contiene las 55 versiones remotas recuperadas y únicamente las nueve pendientes propuestas. No es un cambio del repositorio.

```bash
supabase db push --linked --dry-run --workdir /tmp/novi-migration-review/deploy
```

Resultado: lista exactamente las nueve versiones anteriores, sin mutar producción.

Ensayo local aislado: `/tmp/novi-migration-review/rehearsal`, proyecto `novi-addon-migration-review`, API `127.0.0.1:55371`, DB `127.0.0.1:55372`. Se aplicó el historial remoto recuperado y las primeras ocho; se agregaron siete proyectos ficticios; se ejecutó la novena y se compararon antes/después. No se restauraron datos personales reales ni se resetearon stacks existentes.

- `node scripts/verify-base-addons-backfill.mjs before ...` → migración final local → `after ...`: PASS; hechos/templates/packages/accesos preservados, cuatro pares de grants, cero pagos fabricados, organizador independiente conservado.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-migration-review/rehearsal pnpm test:integration tests/integration/base-addons-activation.test.ts tests/integration/production-onboarding.test.ts tests/integration/request-intake.test.ts`: PASS; 3 suites / 21 tests.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-migration-review/rehearsal pnpm test:e2e e2e/base-addons-request.spec.ts --workers=1 --retries=0`: PASS; 2 tests a 390/1440 px con env local, build de producción y persistencia real de `requested_addons`. La solicitud no crea proyecto ni intake privado.

Estos resultados acreditan la secuencia con datos ficticios; no sustituyen un respaldo y ensayo de restauración del estado real.

## Aplicación después de revisión humana

1. Refrescar inventario y preflight justo antes de operar; comparar con los siete proyectos revisados y volver a revisar cualquier cambio.
2. Obtener respaldo verificable de esquema, datos, grants/ACL y funciones (incluidos accesos/organizadores y esquema de auth), cifrado fuera de git; comprobar restauración en un entorno protegido. Conservar referencias de Storage: un dump SQL no respalda los blobs.
3. Registrar snapshot previo de hechos/assets, templates/packages, accesos y estados, pagos y snapshots públicos. No publicar PII ni tokens.
4. Aprobar explícitamente las nueve versiones y la exclusión del cambio de paquetes, con una ventana coordinada. Evitar solicitudes/operaciones administrativas durante los estados intermedios. Confirmar que la app servida corresponde a ADR 0024.
5. Volver a ejecutar el dry-run del directorio aislado y comprobar la lista exacta. Sólo tras autorización ejecutar `supabase db push --linked --workdir /tmp/novi-migration-review/deploy --yes`.
6. Verificar historial, columnas del request, nuevas RPC y ACL, siete accesos preservados, ocho grants evidenciados, cero cambios de pagos/paquetes, snapshots públicos intactos y organizador independiente con su estado original.
7. Probar solicitud pública sin cobro, revisión administrativa sin acceso automático y activación tras pago; verificar clientes publicados e invitados. El precio base del PR #273 es dato de catálogo y no modifica precios acordados históricos.

Si una etapa falla, mantener adquisición/operaciones restringidas y revisar qué versiones quedaron aplicadas antes de reintentar. No borrar historial, no restaurar paquetes como autoridad ni emitir tokens para esquivar el gate. Rollback mediante versión de código compatible y, si es necesario, migración correctiva revisada y respaldos; ver `docs/base-addons-activation.md`.
