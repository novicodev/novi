# #343 — intención pública y confirmación de entrega

La solicitud conserva todos los addons comerciales válidos sin exigir receta React.
La confirmación Novi conserva el gate exacto de diseño/variante/release/capacidades;
Astro conserva la evidencia administrativa. No cambian la migración, los snapshots
históricos, los precios, las reglas de pago, los grants ni la activación.

Se integró `origin/main` `3e2a2f3` con #346/#347/#348. El conflicto del handoff
se resolvió conservando los recorridos completos Novi y Astro, parametrizados a
390/1440. La fixture de activación incorporada desde main declara ahora destino
Astro mediante el helper existente y busca al admin con la misma paginación de
las suites de integración (el stack restaurado tiene más de una página de usuarios).

## Evidencia local

Stack sintético restaurado: project ID `novi336`, API `127.0.0.1:55341`, DB
`127.0.0.1:55342`, workdir `/tmp/novi336-local`. Claves obtenidas exclusivamente
de `supabase status` local para `.env.test.local`; no se usó `.env.local`.
La migración ya estaba registrada en su backup; no se modificó ni reaplicó.

- `pnpm lint`: 0 errores / 13 warnings previos.
- `pnpm typecheck`: correcto.
- `pnpm build`: correcto con variables de `.env.test.local`.
- `git diff --check`: correcto para esta corrección.
- RED: quote/configuration/delivery, 4 expectativas fallidas antes de quitar el gate público.
- `pnpm test --maxWorkers=2`: 212 archivos / 1.740 pruebas correctas.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi336-local pnpm test:integration --maxWorkers=2`: 43 archivos / 246 pruebas correctas.
- `pnpm test:e2e e2e/base-addons-request.spec.ts e2e/request-design-handoff.spec.ts e2e/request-whatsapp-handoff.spec.ts e2e/production-settings.spec.ts e2e/admin-activation.spec.ts --workers=1`: 12 journeys comerciales/producción correctos; 2 fixtures de activación fallaron por paginación de usuarios.
- Tras corregir la fixture: `pnpm test:e2e e2e/admin-activation.spec.ts --workers=1`: 2/2 correctos. Total: 14 recorridos verificados.

La integración verifica vino-editorial con música y galería/sobre, snapshot e
idempotencia, rechazo Novi/ausencia de evidencia Astro sin jerarquía, cierre Astro
válido, prohibición de producción Novi, replay concurrente, históricos incompatibles
y NULL. El handoff E2E prueba Astro con los tres extras y Novi con RSVP, pagos
parciales, depósito confirmado, cero grants/accesos antes de activar, grants exactos
después de activar y acceso al onboarding con snapshot original intacto. Producción
verifica publicación/revisión Rosa y XV. Activación verifica recarga y rotación.

Capturas revisadas: [configuración pública](public-intent-390.png) y
[solicitud Astro conservada](astro-intent-390.png). Sin overflow en 390/1440.
Chromium Linux; no certificación de Safari físico ni deployments Astro externos.

Los resultados remotos CI/Preview corresponden al commit publicado y se comprueban
por separado. Un preview correcto no prueba que haya migraciones aplicadas allí.

Stack `novi336` detenido con backup conservado y servidor E2E :3100 detenido.
Stacks preexistentes `novi`, `novi72`, `novi301`, herramientas MCP y
`enqntra_postgres` preservados. Sin migraciones ni datos alojados modificados.
