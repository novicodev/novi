# #278 — Producción de Rosa desde el workspace

Revisión de PR #299, 2026-10-19. Rama existente `codex/278-production-settings`.
Base visual/versionada: #296 / #297, `rosa-ceremonial@1`.

## Recorrido del operador

1. Pedido confirmado Rosa, alcance/pago vigentes y onboarding disponible.
2. Abrir el resumen existente. Confirmar explícitamente Tul floral; elegir una
   fotografía autorizada o el arte del diseño. El foco aparece solo con fotografía.
3. Guardar. Los cambios pendientes bloquean generar/aprobar/publicar; una revisión
   obsoleta solicita recargar. No hay selectores de paleta o tipografía.
4. Generar sin brief creativo, revisar preview autenticado, aprobar explícitamente
   y publicar en la ruta canónica.
5. Corregir información o fotografía/foco, regenerar, revisar, aprobar y republicar.
   El snapshot público anterior permanece durante esos cambios. Otro proyecto no cambia.

La composición, tipografía, paleta, arte y animaciones pertenecen al template.
Nuevos proyectos usan `rosa-malva` / `italianno-playfair`. Los valores alternativos
ya persistidos permanecen fijos y compatibles; no se reescriben settings ni snapshots.
No se modificaron JSX/CSS, schemas o assets de Rosa v1 ni templates legacy.

`projects.catalog_design_id` y el pedido confirmado son autoridad. Se revisaron
`OrderScopeSchema`, `buildOrderSnapshot` y el RPC de confirmación: no existe una
variante persistida en ese contrato. Se mantiene confirmación inicial del operador,
sin inferir thumbnails, snapshot de solicitud o defaults silenciosos. Una variante
incompatible en el pedido se rechaza. Otras familias siguen pendientes sin fallback.
Shared e históricos conservan sus rutas; no muestran los controles de Rosa.

Los servicios contratados se distinguen de las capacidades ejecutables de Rosa v1.
No se implementan música, galería, sobre animado ni RSVP interno. El panel avisa
sobre los servicios efectivos contratados que la release no ejecuta.

## Problemas corregidos

- Se eliminaron selectores visuales, confirmaciones repetidas y estado de revisión
  duplicado. La DB también impide cambiar presets mediante llamadas directas.
- Se bloquean acciones de runtime mientras hay cambios de fotografía sin guardar.
- Se explica autorización de fotografía, variante incompatible, datos comerciales
  pendientes, esquema ausente y conflicto de revisión sin mostrar errores SQL.
- El E2E con onboarding real detectó dos formatos existentes de storage:
  `projects/<id>/assets/...` y `<id>/...`. El guard admite ambos y comprueba
  que pertenecen al mismo proyecto, además de la propiedad de la fila. JPEG/PNG/WebP/GIF coinciden con los tipos publicables del sistema.
- Las actualizaciones administrativas de evento/pedido/pago/request/grants no
  invalidan. Cambios de contenido, permisos, alcance y pago efectivo sí invalidan.
  Para Rosa solo cuenta el hero seleccionado; brief/galería ajenos no son fuentes.
- El marcado de draft obsoleto también compara `runtime_revision`, para no retirar
  una aprobación más reciente tras una operación concurrente.

## Integración, despliegue y rollback

No se ejecutaron migraciones alojadas, cambios productivos ni merge.

1. Revisar ambas migraciones, respaldo y permisos reales del entorno objetivo.
2. Con autorización explícita, aplicar primero
   `20261018235940_project_production_settings.sql` y después
   `20261019235343_refine_production_settings_sources.sql`.
   La segunda es aditiva: el archivo original no se altera.
3. Ejecutar `supabase/verification/issue_278_preflight.sql` en modo solo lectura.
   Comprueba columnas, RPC service-only, RLS, guards y trigger selectivo de revisión.
   También revisar los avisos/advisors del entorno objetivo y el historial aplicado.
4. Solo entonces desplegar la aplicación. Si merge a `main` activa despliegue
   automático, las migraciones y el preflight deben completarse antes del merge.
   Una preview automática, aunque figure Ready, no aplica SQL ni acredita este flujo.
   Antes del esquema nuevo, las acciones fallan cerrado con un mensaje operativo;
   no habilitan un fallback. La ruta pública conserva el snapshot existente.
5. Verificar preview privado, publicación canónica y regresiones con datos autorizados.
   La aceptación visual y el piloto productivo requieren revisión humana aparte.

Rollback: retirar primero la aplicación dependiente. Preferir conservar las columnas
aditivas y snapshots. Para revertir únicamente la segunda migración, restaurar las
funciones/triggers de `20260925043554` y `20261018235940`, y retirar el trigger y
función `keep_release_visual_defaults`. Antes de retirar la primera migración,
respaldar settings y restaurar las invalidaciones originales; no borrar ni
reinterpretar documentos publicados. No se ejecutó rollback productivo.

## Evidencia local de esta revisión

Stack de compatibilidad `novi-299`: API `127.0.0.1:55341`, DB `127.0.0.1:55342`.
Verificación final desde cero: `novi-299-verification`, API `127.0.0.1:55345`,
DB `127.0.0.1:55346`, todas las migraciones aplicadas mediante reset local aislado.
La prueba de compatibilidad crea settings alternativos antes de la migración
aditiva y confirma que editar el foco conserva esos valores después. El preflight
falla antes de la migración aditiva y pasa después. Ningún stack ajeno fue reseteado.

| Verificación | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores; 13 warnings existentes |
| `pnpm typecheck` | Pass |
| `pnpm test --maxWorkers=2` | 180 archivos / 1.449 pruebas pass |
| `NOVI_TEST_SUPABASE_WORKDIR=…/novi-299-verification pnpm test:integration --maxWorkers=2` | 35 archivos / 203 pruebas pass |
| Build + seis suites E2E afectadas, `--workers=1` | 15 pass; 1.5m incluido build/start |
| Repetición de producción A/B con capturas guardadas y foco por teclado | 1 pass; 35s incluido build/start |
| Preflight de esquema/permisos | Pass en stack de compatibilidad y DB limpia |
| `supabase db advisors --local … --type security --level error --fail-on error` | Sin errores en ambos stacks |
| `git diff --check` | Pass |

Pruebas añadidas: presets cerrados y compatibilidad, variantes comerciales,
metadata administrativa sin invalidación, cambios de permisos y assets consumidos,
CAS de settings/aprobación/publicación y compensación de media tras conflicto.
No se relajaron constraints ni expectativas existentes para obtener resultados verdes.

La prueba E2E A/B completa onboarding desde el navegador y sube dos imágenes
sintéticas distintas. Confirmación/pago/activación del pedido usan RPC reales para
preparar el entorno; generación/preview/aprobación/publicación y correcciones
posteriores usan la UI existente. Ambos proyectos usan la misma release y defaults,
sin código, registros o deployments por cliente. La base comercial exige WhatsApp
en onboarding; ambos casos lo capturan con contactos sintéticos distintos. La
omisión de RSVP se verifica por separado en `rosa-release.spec.ts`. Comprueba conservación pública,
aislamiento, sesión de preview y conflicto entre dos pestañas del operador.

Se inspeccionaron las capturas del panel guardado a 390/1440 y A/B, incluido
el nombre largo a 320. La navegación fotografía → foco por Tab pasa; las suites
del renderer cubren reduced motion y omisión de bloques opcionales.
La regresión Shared regenera capturas de #217; se restauraron para no mezclar evidencia.

Capturas: [panel 390](production-panel-390.png), [panel 1440](production-panel-1440.png),
[A 390](rosa-a-390.png), [B 390](rosa-b-390.png),
[B 320 / nombre largo](rosa-b-320.png). La prueba también captura 768/1440.

## Pendientes humanos

Revisión SQL y autorización/ejecución del orden de despliegue en el entorno objetivo;
aceptación visual explícita de Rosa comparada con #297; piloto con datos/medios
autorizados y medición real de una segunda instancia en <=15 minutos. Las pruebas
sintéticas y capturas no equivalen a esa aceptación. #278 permanece como referencia;
no se abrieron issues adicionales ni se declara aceptada visualmente la release.
