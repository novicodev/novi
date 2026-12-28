# Cotización de solicitud comercial — #285

La solicitud guarda el precio que el visitante revisó, con diseño, variante y desglose inmutable. Base: 59.900 COP, o 79.900 COP en las Invitaciones en movimiento; addons: catálogo canónico. La revisión administrativa posterior sigue determinando el alcance y precio acordados del pedido.

## Contrato

`commercial_snapshot` es JSONB nullable, versión 1, calculado en servidor. Contiene `design`, `variant`, `base`, `addons`, `currency` y `total`. `pricing.ts` comparte evidencia de líneas con el snapshot administrativo de pedido. El input público conserva `requestedAddons` y los demás campos existentes; `reviewedQuote` sólo sirve para detectar diferencias, nunca como fuente de precios.

Para un diseño seleccionado, una cotización ausente o distinta devuelve `QUOTE_REVIEW_REQUIRED` y el desglose vigente. La interfaz requiere «Aceptar nuevo total y enviar solicitud»; el servidor vuelve a comparar en ese envío. No consume el rate limit ni inserta durante la solicitud de revisión. Retry y carrera de inserción recuperan el snapshot por `idempotency_hash`, antes de reconstruir precios históricos. Una violación única sin esa fila devuelve error de persistencia.

Los históricos y el intake legacy sin selección conservan NULL: Por confirmar. No hay backfill. La solicitud no crea proyecto, assets, grants, intake ni token. Los addons no tienen referencias de demo aprobadas todavía: `demoUrl` es opcional y el CTA se omite sin destino. La prueba de componente usa una referencia sintética para verificar que el enlace queda fuera del label de selección.

Volver a configurar reutiliza el componente existente y mantiene contacto, nota, consentimiento, tipo y fecha en memoria. Recargar o abandonar la página no persiste datos personales en el navegador.

## Migración y revisión humana

`20261007194033_service_request_commercial_snapshot.sql` añade la columna nullable, una restricción de forma y un trigger de inmutabilidad. Preserva RLS/policies de administración y el insert exclusivo del servidor; no añade acceso anónimo. No requiere nuevas variables de entorno, dependencias ni índices: los retries usan el índice único existente.

Se verificó en un stack aislado `novi-285`, API `127.0.0.1:55361`, DB `127.0.0.1:55362`, con todas las migraciones del repositorio. No se modificó el stack compartido ni se aplicaron migraciones productivas. Antes de desplegar, una persona debe revisar la migración y el historial del destino; desplegar la columna antes de la aplicación, que la necesita para lookup/insert.

Rollback: primero revertir la aplicación. Preferir mantener la columna y evidencia para evitar pérdida histórica. Si se decide retirar el esquema, archivar/exportar los snapshots y revisar un nuevo cambio append-only que retire trigger, función, constraint y columna; no ejecutar un DROP ni eliminar evidencia como parte de este issue.

## Validación local (2026-10-07)

- `pnpm lint`: pasa, 0 errores y 13 warnings preexistentes.
- `pnpm typecheck`: pasa.
- `pnpm test`: 164 archivos, 1.342 pruebas pasan.
- `pnpm build`: pasa con entorno de pruebas exclusivamente local.
- `pnpm test:integration tests/integration/request-commercial-snapshot.test.ts`: 2 pruebas pasan; carrera real, retry, snapshot inmutable, aislamiento y RLS.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-285-stack pnpm test:integration`: 30 archivos, 172 pruebas pasan. El primer recorrido completo detectó que las comprobaciones SQL consultaban el stack compartido y que dos suites financieras requieren proyectos previos; se configuró el workdir aislado y se repitió con los fixtures generados por las suites anteriores. No se cambiaron esos tests ni contratos financieros.
- `pnpm test:e2e e2e/base-addons-request.spec.ts e2e/request-design-handoff.spec.ts --workers=1 --retries=0`: 3 pruebas pasan sobre build de producción. Verifica 390/1440 px, importes individuales, preservación de todos los datos al reconfigurar, fecha/tipo vivos, rechazo de importe manipulado, revisión explícita, persistencia y enlaces previos.
- `supabase db advisors --workdir /tmp/novi-285-stack --local --type security --level warn --fail-on error`: pasa sin errores; sólo warnings anteriores por search paths de funciones existentes. La función nueva tiene `security invoker` y `search_path` fijo.
- `supabase migration list --workdir /tmp/novi-285-stack --local`: historial local incluye la migración nueva.
- `git diff --check`: pasa.

El primer test de navegador para revisión de precio tuvo una colisión de selector con el route announcer de Next; se filtró el alert por su mensaje y la repetición final pasó. El test modifica el importe enviado para recorrer la misma respuesta de revisión; no representa un cambio de catálogo en producción.

QA visual inspeccionada a 390 y 1440 px, sin overflow horizontal. Capturas con datos ficticios:

![Solicitud a 390 px](qa/issue-285/request-390.png)

![Solicitud a 1440 px](qa/issue-285/request-1440.png)
