# Issue #335 — autorización del borrado creativo (U01)

Base: `origin/main` `0671531`. Implementación local en `codex/335-protect-creative-deletion`.

## Comportamiento

Antes de Storage, la action exige token activo, acceso comercial verificable,
pertenencia al proyecto, propósito creativo admitido (`invitation`, `reference`
o `NULL` legado), entitlement aplicable y ruta creativa contenida.
Los errores de lectura del acceso se rechazan explícitamente; un error al cargar
servicios contratados devuelve `COMMERCIAL_UNAVAILABLE` sin mutaciones.
El DELETE SQL vuelve a aplicar el filtro creativo existente.

Los productores actuales `projectAssetPath` y `clientProjectAssetPath` escriben
respectivamente `{projectId}/assets/…` y `projects/{projectId}/assets/…`.
Ambos formatos siguen admitidos, también para `NULL` legado. La migración
`20260908010000_project_payments.sql` reserva `payment_receipt` y su FK compuesta
impide que un pago conserve una referencia con propósito NULL. El namespace
`payment-receipts/` se rechaza incluso ante clasificación creativa incorrecta.
No se cambian schema, grants, pagos, publicaciones ni contratos comerciales.

Las dos pruebas diagnósticas de #322 pasan a suites de regresión descubiertas
por los runners normales. Sus configs históricas redirigen a las nuevas suites;
el defecto original sigue documentado en el historial git de `0671531`.

## Validación local (2026-11-05)

- RED: nueva suite contra la base vulnerable: 9 fallos, incluyendo borrado de
  comprobante, error de acceso ignorado y namespace financiero con purpose NULL.
- `pnpm lint`: pasa, 0 errores; 13 warnings preexistentes.
- `pnpm typecheck`: pasa.
- `pnpm test --maxWorkers=2`: 200 archivos, 1596 pruebas pasan.
- Suite enfocada final: 33 pruebas pasan; cero llamadas destructivas en rechazos,
  ambos prefijos creativos, NULL legado y extensiones creativas admitidas.
- `pnpm build`: pasa con variables de `.env.test.local` inyectadas al proceso.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi335-local pnpm test:integration`:
  39 archivos, 219 pruebas pasan. Incluye PNG privado real con comparación de
  bytes, fila de asset y pago intactas, proyecto ajeno, rotación/revocación de
  token y borrado creativo permitido.
- `pnpm test:e2e e2e/production-onboarding.spec.ts`: 2 recorridos Chromium pasan
  (390 y 1440 px) contra build de producción local en :3100. En 1440 se modifica
  una solicitud real de Server Action para enviar el UUID del comprobante:
  rechazada, bytes/asset/pago intactos, sin mostrar datos financieros en la UI;
  después se permite borrar el creativo y se comprueba objeto/fila ausentes.
- `git diff --check`: pasa.

El primer intento de integración usó un respaldo `novi` desfasado; la aplicación
local de migraciones se detuvo ante una función ya existente. Se conservó ese
respaldo y se inició `novi335` limpio desde las migraciones del repositorio en
`/tmp/novi335-local`, puertos `127.0.0.1:553xx`, sin resetear datos existentes.
Una primera ejecución completa en el stack aislado necesitó agregar
`NOVI_TEST_SUPABASE_WORKDIR` para las pruebas que consultan la CLI: la ejecución
final completa pasó. Solo se usaron credenciales locales y fixtures sintéticos.

## Límites y reversión

La validación del token y del recurso ocurre antes de la destrucción, pero no
mantiene un bloqueo transaccional entre Auth/SQL y Storage. Rotación o revocación
concurrente después de esa lectura, o reclasificación/cambio de ruta concurrente,
no tienen garantía de exclusión mutua. Las pruebas verifican revocación y rotación
ya persistidas, no una carrera concurrente. Storage y DELETE SQL siguen siendo
operaciones separadas; recuperación de fallos parciales corresponde a U02 #337.
La FK protege integridad SQL, no compensa Storage.

Revertir cambios compatibles manteniendo siempre el gate de comprobantes. Si
una reversión lo elimina, suspender el borrado afectado y corregir adelante.
No hay migración nueva ni aplicación alojada. CI remoto y producción no se
verificaron en esta sesión.
