# #336 — Disponibilidad comercial y destino explícito

Base inicial: `004b6b5`. Actualización tras revisión: `origin/main` `3e2a2f3` (#346/#347/#348). Sin lecturas/escrituras alojadas.
Decisión autorizada: [ADR 0034](../../adr/0034-commercial-delivery-destination.md).
Contrato de settings coordinado con [ADR 0032](../../adr/0032-confirmed-production-settings.md) / #278.

## Matriz verificable actual

El soporte efectivo para confirmar producción Novi se calcula desde `productionManifestForSelection`, que reutiliza
la resolución de recetas de `productionSettings.ts`, y los grants/capabilities de
`addons.ts` + `entitlements.ts`. No hay registry adicional. El Kit no acredita soporte.

| Diseño | Variante | Release Novi compatible | Soporte efectivo Novi | Cierre Astro |
|---|---|---|---|---|
| rosa-ceremonial | tul-floral | rosa-ceremonial@1 | novi-rsvp | Base; extras solo con atestación/evidencia administrativa |
| rosa-ceremonial | retrato-suave, ornamental | Ninguna | Ninguno | Igual, sin inferir destino |
| xv-romantico | jardin-floral | xv-romantico@1 | novi-rsvp | Igual |
| jardin-encantado | bosque-luminoso, atardecer | Ninguna | Ninguno | Igual |
| vino-editorial | vino-tipografico | Ninguna | Ninguno | Igual |
| cielo-de-ensueno | luna-violeta, noche-estrellada, azul-etereo | Ninguna | Ninguno | Igual |
| tierra-editorial | tinta-y-piedra | Ninguna | Ninguno | Igual |
| ritual-dorado | azul-ceremonial | Ninguna | Ninguno | Igual |
| cielo-floral | cielo-luminoso | Ninguna | Ninguno | Igual |
| luz-de-gracia | arco-eucaristico | luz-de-gracia@1 técnica; venta deshabilitada | Ninguno | Cierre nuevo deshabilitado; histórico preservado |

En las releases Novi habilitadas música, galería y sobre se rechazan al
confirmar el pedido Novi. Novi RSVP (29.900 COP) sustituye WhatsApp y conserva gestión de
invitados; base sigue 59.900 COP. Todas las familias habilitadas permiten solicitar los cuatro addons comerciales,
aunque no exista receta React. El precio es canónico y la disponibilidad final
requiere confirmación administrativa. La selección se conserva en la solicitud
y su snapshot; no concede grants ni accesos. La disponibilidad Astro se confirma
por acuerdo concreto, sin imponer una receta React ni abrir una excepción genérica.
No se despliega ni modifica un proyecto Astro desde este correctivo.

## Persistencia y replay

El snapshot de pedido conserva `version: 1` y añade `variant` y `delivery` de forma
aditiva. No se reescriben snapshots originales. La transacción y las restricciones
existentes siguen siendo la autoridad de precio/pago/actor/revisión/idempotencia.
El gate DB se aplica después de la rama de replay y antes de crear customer/order/
project/event. La acción recupera la evidencia persistida al repetir un cierre;
no la reconstruye con precios actuales. NULL histórico sigue NULL.

La release comercial fijada debe coincidir al guardar settings y generar/publicar
por el lifecycle existente. Astro mantiene sus operaciones administrativas/pago,
pero el destino explícito bloquea settings y salida Novi en servidor y DB.
`project_mode` sigue describiendo el registro administrativo; no selecciona destino.

## Validación inicial (antes de la revisión)

Los resultados siguientes corresponden al head inicial. La validación actual y
los recorridos Astro/Novi se registran en [follow-up.md](follow-up.md).

### Entorno y comandos

Stack aislado: `/tmp/novi336-local`, project ID `novi336`, API `127.0.0.1:55341`,
Postgres `127.0.0.1:55342`. Los contenedores preexistentes `*_novi`, los MCP y
`enqntra_postgres` se preservan. `.env.test.local` contiene solo claves sintéticas
locales; nunca se copió `.env.local`.

Con CLI 2.109.1 el stack fresco carecía de los defaults históricos de privilegios
que esperan las migraciones antiguas. Solo en el stack aislado se restauraron los
privilegios predeterminados de tablas para roles locales y se reaplicaron, en orden,
todos los GRANT/REVOKE de tablas versionados. El conjunto RLS completo se ejecuta
después de esa preparación. Este bootstrap no forma parte de la migración ni
justifica modificar privilegios de producción. En un stack nuevo equivalente,
los defaults históricos deben prepararse antes de aplicar las migraciones.

| Comando | Resultado |
|---|---|
| `pnpm lint` | 0 errores; 13 warnings previos en archivos ajenos al correctivo |
| `pnpm typecheck` | Correcto |
| `pnpm test --maxWorkers=2` | 203 archivos / 1.627 pruebas correctas |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi336-local pnpm test:integration --maxWorkers=2` | 41 archivos / 237 pruebas correctas |
| `pnpm test:e2e e2e/base-addons-request.spec.ts e2e/request-design-handoff.spec.ts e2e/request-whatsapp-handoff.spec.ts e2e/production-settings.spec.ts --workers=1` | 10 pruebas correctas, incluidos 390/1440 y salida Novi bloqueada para Astro |
| `pnpm build` | Correcto con `.env.test.local` inyectado; además E2E construye antes de `pnpm start` |
| `supabase db advisors --local --workdir /tmp/novi336-local --type security --level error` | Sin errores |
| `supabase db lint --local --workdir /tmp/novi336-local --schema public,novi_private --level error` | Sin errores |
| `supabase migration list --local --workdir /tmp/novi336-local` | Migración nueva registrada en el stack local |
| `pnpm exec vitest run --config docs/audits/issue-320/vitest.config.ts` | 6 regresiones seguras correctas |
| `git diff --check` | Correcto |

RED: dos regresiones contra las funciones originales de `004b6b5` fallan porque
Rosa acepta música en quote y cierre; se cargaron copias temporales cambiando solo
los imports relativos para el harness. Véase [salida baseline](baseline-red.txt).
El comando `pnpm exec vitest run --config /tmp/336-baseline.config.mjs` termina en
exit 1 esperado para esa revisión, no para el correctivo. GREEN: unitarias,
integración real y journeys de navegador verifican rechazo temprano. REFACTOR:
se comparte el resolver de recetas y el vocabulario canónico de grants; las
fixtures eligen Astro/Novi explícitamente, sin fallback. La evidencia diagnóstica
COM-01 se sustituye por expectativas de comportamiento seguro.

La integración incluye cero jerarquía en rechazos, cierre concurrente una sola vez,
servicio-only/anon/no-admin, snapshot inmutable, prohibición de salida Novi para
Astro y replay histórico (incluido NULL) sin recalcular precios. E2E prueba payloads
forjados de submit/cierre, re-revisión explícita del precio, base/Novi RSVP,
Astro con evidencia, URLs/variantes antiguas y pago/activación. Los tres journeys de
settings/publicación comprueban que el contrato #278 conserva las releases Rosa/XV.
Las publicaciones de prueba son sintéticas y exclusivamente locales.

Capturas revisadas: [configuración 390](configuration-390.png),
[configuración 1440](configuration-1440.png), [cierre Astro](close-astro.png) y
[cierre Novi después de rechazar un payload forjado](close-novi.png). No se observó
desbordamiento horizontal en 390/1440. Chromium Linux: sin certificación de Safari
físico, despliegues Astro externos ni operación con datos alojados.

CI y Vercel Preview se reportan aparte; un build no demuestra que la migración esté
aplicada en un entorno alojado. Este correctivo no autoriza aplicarla allí.

## Riesgos y reversión

- La evidencia Astro es una atestación del administrador, auditada con el actor y
  ligada al alcance inmutable; no detecta automáticamente soporte ni certifica un
  despliegue. Automatizarlo requeriría un issue operativo separado.
- Migración append-only: `20261107000734_commercial_delivery_destination.sql`.
  No añade columnas/RLS ni backfill. Actualiza la conversión service-only y añade
  guards sobre los contratos existentes. Revisión humana antes de producción.
- Rollback de presentación manteniendo el gate seguro. No restaurar confirmación
  sin destino/soporte ni borrar la evidencia añadida. No reescribir acuerdos/grants.
- Las caracterizaciones COM-01 del audit #320 se sustituyen por regresiones seguras;
  COM-02/COM-03 conservan su evidencia histórica y unidades U05/U06 separadas.

## Limpieza de sesión

`supabase stop --workdir /tmp/novi336-local` completado, conservando el backup de
volúmenes. El servidor E2E :3100 quedó detenido. `docker ps` confirma que solo
permanecen los servicios anteriores a la sesión: stack `novi`, cuatro servidores
MCP y `enqntra_postgres`. No se detuvieron ni modificaron esos servicios.
