# #310 — Countdown por proyecto

## Contrato

`rosa-ceremonial@1` y `xv-romantico@1` admiten el campo opcional
`countdownVariant: "classic" | "editorial"` en sus settings privados y en
`design` del artefacto. Sus allowlists proceden de la receta de cada release.
El campo ausente conserva `classic` mediante la equivalencia explícita de v1,
sin normalizar documentos, reescribir snapshots o consultar defaults mutables.
La revisión de settings sigue siendo la revisión CAS existente; la release exacta
versiona el contrato de presentación. No hay una segunda fuente de configuración.

El workspace guarda mediante la action/RPC existente. La proyección explícita de
settings en `runtime/actions.ts` entrega la elección al compiler; el fingerprint
de settings y el del artefacto la incluyen. Preview y publicación proyectan el
valor del documento, sin leer los settings actuales. Guardar invalida aprobación
y marca el draft obsoleto mediante el trigger existente; `published_runtime`
permanece vigente hasta una nueva aprobación/publicación. Hero, sus requisitos
de fotografía, presets, entitlements y Shared/legacy conservan sus reglas.

## Migración y rollback

`20261027235249_countdown_project_selection.sql` sustituye únicamente el guard
existente para aceptar la clave opcional cerrada en ambas releases exactas.
Preserva autorización, CAS, validación de media y permisos. No añade tablas,
columnas, RPC, grants ni backfills. El RPC conserva su restricción service-only.

Requiere revisión humana y aplicación antes de desplegar la aplicación que guarde
el campo. La validación de aplicación rechaza valores desconocidos; una base sin
la migración rechaza el campo, sin alterar el proyecto.

Rollback: restaurar la aplicación anterior manteniendo el guard aditivo y los
documentos existentes. No retirar claves persistidas ni restaurar el guard de
siete claves mientras existan proyectos con la selección. Una aplicación anterior
puede no interpretar documentos nuevos: restaurarla no garantiza render de las
publicaciones nuevas. Para un rollback completo compatible hay que preparar una
versión que siga leyendo ambos formatos; no degradar snapshots publicados.

## Añadir selección a otra release

1. Declarar soporte aprobado en su receta/manifiesto y fijar la equivalencia
   histórica en la proyección local de esa release.
2. Extender su schema estricto de settings/artefacto sin cambiar documentos previos.
3. Verificar autorización comercial, guard SQL y proyección explícita al compiler.
4. Usar el panel y lifecycle existentes; probar fingerprint, CAS, A/B, snapshot
   público preservado y render responsive. La presencia en el Kit no habilita
   soporte operativo. No extender Hero ni otra release implícitamente.

## Evidencia

Validación ejecutada exclusivamente contra el stack local aislado
`novi-310-verification` en `127.0.0.1:553xx`.

- `pnpm lint`: 0 errores, 13 warnings existentes.
- `pnpm typecheck`: pass.
- `pnpm test --maxWorkers=2`: 195 archivos, 1.528 pruebas pass. Tras reforzar
  el negativo de snapshots, las seis pruebas de selección se repitieron: pass.
- `pnpm test:integration --maxWorkers=2`: 38 archivos, 219 pruebas pass contra
  una base local creada desde todas las migraciones, incluida la nueva.
- `pnpm build`: pass con variables exclusivamente locales, ejecutado por el
  harness E2E sobre el código final.
- `pnpm test:runtime-bundle`: pass.
- `supabase db lint --local --level error --fail-on error`: pass.
- `supabase db advisors --local --type security --level error`: sin incidencias.
- Consulta de permisos local: guard y RPC son security invoker y no ejecutables
  por anon/authenticated. Migración nueva presente en el historial local.

`pnpm test:e2e e2e/production-settings.spec.ts e2e/shared-runtime-publication.spec.ts e2e/legacy-edit-publish.spec.ts --workers=1`: 8 pass (ejecución final sin retries). Las pruebas toman capturas a 320/390/768/1440
para ambas variantes en ambas releases, verifican overflow, teclado/foco, media y
reduced-motion, además del recorrido de producción y regresiones Shared/legacy.
Se revisaron visualmente el panel, ambas variantes móviles y una vista amplia de
XV. No se modificó la composición ni el CSS de las invitaciones.

La primera ejecución detectó un fallo de layout de Chromium al cambiar fotografía:
la contención inline-size del FieldGroup dejaba controles con caja de tamaño cero.
Se desactiva únicamente esa contención en el grupo del panel, que usa breakpoints
de viewport. El E2E verifica selección antes/después de fotografía y foco por Tab.
Las ejecuciones intermedias fallidas se corrigieron; no se relajaron expectativas.

Capturas sintéticas guardadas:

- Rosa: [editorial](rosa-ceremonial-editorial-390.png),
  [classic](rosa-ceremonial-classic-390.png), [panel](rosa-ceremonial-panel-390.png).
- XV: [editorial](xv-romantico-editorial-390.png),
  [classic](xv-romantico-classic-390.png), [panel](xv-romantico-panel-390.png).

Sin migraciones alojadas, despliegues ni publicación de proyectos reales.

Limpieza: stack `novi-310-verification` detenido con `--no-backup`, eliminando
únicamente sus contenedores/volúmenes sintéticos. Configuración temporal restaurada;
no se alteró el stack local preexistente.
