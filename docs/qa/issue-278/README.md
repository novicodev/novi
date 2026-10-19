# #278 — Operación de Rosa con settings privados

Base: `origin/main` / merge #297 `3353d1c`.
Trabajo aislado: `codex/278-production-settings` en `/tmp/novi-278`.

## Recorrido del operador

1. Partir de pedido confirmado Rosa con alcance/pago vigentes y facts/assets capturados.
2. Abrir resumen del workspace. Confirmar Tul floral y elegir presets, media y foco.
3. Guardar ajustes. Un guardado obsoleto se rechaza: recargar y revisar antes de repetir.
4. Generar sin brief creativo, revisar preview privado, aprobar explícitamente y publicar.
5. Corregir fuentes/settings, regenerar, revisar, reaprobar y republicar. La versión
   pública anterior permanece mientras se edita; otro proyecto conserva su documento.

Rosa v1 no ejecuta música, galería, sobre animado ni Novi RSVP. Una selección pública
no habilita addons ni reemplaza la confirmación comercial. Diseños/variantes sin
adaptación, releases desconocidas y media no autorizada fallan cerrado.

## Migración y rollback

`20261018235940_project_production_settings.sql` añade una columna privada al
proyecto, un token CAS al evento, un RPC service-only y guards/invalidaciones.
No cambia grants públicos, RLS, storage, vista pública ni snapshots existentes.
El guard SQL permite editar settings solamente al servicio autorizado (o postgres
para administración local); authenticated admin conserva lectura bajo RLS.

Antes de producción: revisión humana de SQL, backup, preflight del esquema y
permisos reales, y autorización explícita para ese entorno. No se ejecutó en DB alojada.

Orden de rollout: aplicar primero la migración revisada/autorizada y después desplegar
la aplicación. Una preview contra un esquema anterior no valida este flujo: las
lecturas de columnas nuevas fallan cerrado. La creación del PR puede activar
previews automáticas de Vercel; no aplica la migración alojada.

Rollback requiere retirar primero la UI/acciones que leen settings/runtime_revision.
Revisar proyectos fijados y conservar un respaldo de settings antes de retirar
persistencia; no borrar ni reinterpretar snapshots publicados. Después:

```sql
drop trigger guard_project_production_settings on public.projects;
drop trigger invalidate_production_settings_runtime on public.projects;
drop trigger zzz_advance_runtime_revision on public.events;
drop trigger invalidate_order_runtime on public.orders;
drop trigger invalidate_payment_runtime on public.project_payments;
drop trigger invalidate_entitlement_runtime on public.project_entitlement_grants;
drop trigger invalidate_request_runtime on public.service_requests;
drop function public.save_project_production_settings(uuid,uuid,integer,jsonb);
drop function public.guard_project_production_settings();
drop function public.invalidate_production_settings_runtime();
drop function public.advance_runtime_revision();
drop function public.invalidate_commercial_runtime();
alter table public.projects drop column production_settings;
alter table public.events drop column runtime_revision;
```

Estos comandos son notas de revisión: no se han ejecutado.

## Evidencia y pendientes

La prueba A/B
usa confirmación/activación comercial mediante RPC y facts/media sintéticos
preparados; opera settings/generación/preview/aprobación/publicación desde la UI.
No representa captura completa de onboarding desde el navegador, un cronometraje
humano ni un piloto en el entorno objetivo. No se presume cumplido el objetivo de
segunda instancia en <=15 minutos. La publicación productiva requiere su autorización.

## Iteraciones de verificación

- RED: mapping aún inexistente; suite nueva falló por módulo ausente. GREEN:
  selección exacta, confirmación requerida, settings fijados y rechazo de valores libres.
- El primer arranque aislado encontró 55362 ocupado por otro stack; no se detuvo ese
  proyecto. Se configuró `novi-278` en 55311/55312. La validación SQL detectó una
  expresión CASE sin paréntesis; se corrigió antes del arranque local satisfactorio.
- El primer E2E usaba un locator exacto de label que incluía texto de las options.
  Se cambió a combobox por nombre accesible y luego a labels explícitos con ID.
- Otra aserción consultaba `project_briefs.id`, inexistente: se corrigió a `project_id`.
- La regresión Shared detectó un guard adicional incorrecto para selección ausente.
  Se retiró: onboarding_flow tiene default y no distingue proyectos históricos.
  Solo familias comerciales presentes gobiernan el mapping; no se cambió su contrato.
- Se inspeccionaron capturas A/390 y B/320: nombre largo completo, ausencia de
  bloques opcionales en B, media y composición de la release conservadas. El panel
  reutiliza Field/Checkbox/Button existentes; labels explícitos, presets legibles y
  colores semánticos. No se alteran el arte ni JSX/CSS versionados de Rosa.
- El servidor de Next emite ocasionalmente `The destination stream closed early`
  durante navegación rápida de las regresiones legacy. Los journeys pasan;
  no se presenta esa advertencia como una prueba fallida ni se oculta en los logs.

## Resultados finales locales

Stack aislado `novi-278`: API `127.0.0.1:55311`, DB `127.0.0.1:55312`.
Creado desde las migraciones actuales más la migración de este PR; sin reset de
otros stacks. `.env.test.local` generado desde status local y `pnpm seed:admin`.

| Comando | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores / 13 warnings existentes |
| `pnpm typecheck` | Pass |
| `pnpm test` | 179 archivos / 1.439 pruebas pass (repetición final sin build/lint concurrentes) |
| `pnpm build` | Pass dentro del webServer Playwright, con env local inyectado |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-278-stack pnpm test:integration --maxWorkers=2` | 35 archivos / 197 pruebas pass |
| `pnpm test:e2e e2e/production-settings.spec.ts e2e/production-onboarding.spec.ts e2e/shared-runtime-publication.spec.ts e2e/rosa-release.spec.ts e2e/legacy-edit-publish.spec.ts e2e/public-invitation-token.spec.ts --workers=1` | 15 pass, 1.2m incluido build/start |
| `pnpm exec supabase db advisors --local --workdir /tmp/novi-278-stack --type security --level error --fail-on error` | Sin errores |
| `git diff --check` | Pass |

Se ejecutaron las seis suites E2E afectadas, no la suite completa. A/B conservan
la misma release, presets propios, contenido/media independientes y paths
públicos opacos; editar/republicar A preserva B. Preview sin sesión no expone
Rosa. El journey de onboarding existente completa cinco pasos a 390/1440.
Las mediciones automáticas no constituyen minutos de trabajo humano.

Capturas inspeccionadas: [panel 390](production-panel-390.png),
[panel 1440](production-panel-1440.png), [A 390](rosa-a-390.png),
[B 390](rosa-b-390.png), [B 320 / nombre largo](rosa-b-320.png).
El E2E también captura 768/1440 en test-results; los assets/versiones de #296
permanecen sin modificar. Las capturas históricas de #217 regeneradas por su
regresión se restauraron para no mezclar evidencia ajena.

Una repetición de unit ejecutada junto a build/lint/types agotó los 5s en dos
pruebas existentes de project-brief. El run anterior completo pasó; se repitió
sin esas tareas concurrentes para verificar el resultado final, sin ampliar
timeouts ni cambiar las pruebas existentes. Resultado final: `pnpm test`, 179 archivos / 1.439 pruebas pass en 8.56s.
