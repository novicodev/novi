# Issue #72: información del cliente y originales privados

Implementación local sobre `origin/main f745b956`, en
`codex/72-project-client-information`. Alcance vigente:
https://github.com/novicodev/novi/issues/72.

Contenido presenta `events.form_answers` con las etiquetas y opciones del
registro existente. Las preguntas aplicables usan resolución comercial y ruta
condicional; las respuestas históricas registradas se conservan incluso fuera de
la ruta actual. Una pregunta requerida sin valor dice «Pendiente de respuesta»;
una opcional vacía dice «Sin respuesta registrada». Un evento ausente y un error
de lectura tienen estados distintos. La lectura no deriva ni escribe configuración.

«Corregir información» enlaza a la corrección existente. Los briefs históricos
siguen legibles y editables; se conserva la creación de brief para flujos legacy.
El catálogo no pide un brief adicional.

Las miniaturas y las acciones Abrir original/Descargar usan una ruta administrativa
que vuelve a verificar Auth, proyecto, asset, propósito creativo, prefijo privado
y estado de operación. Firma por 60 segundos en el bucket privado existente.
Las referencias y archivos sin consentimiento no se describen como autorizados
para publicación. Los comprobantes financieros no se listan ni firman aquí.
Errores del listado se muestran con reintento; los archivos pendientes carecen
de miniaturas y enlaces a originales.

## Verificación local

| Comando | Resultado |
| --- | --- |
| `pnpm lint` | 0 errores; 13 advertencias existentes en el repositorio |
| `pnpm typecheck` | aprobado |
| `pnpm test --maxWorkers=2` | 206 suites; 1663 pruebas aprobadas |
| `pnpm build` | aprobado |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-72-stack pnpm test:integration` | 41 suites; 234 pruebas aprobadas |
| `pnpm test:e2e e2e/project-client-information.spec.ts` | 2 recorridos aprobados; incluye build de producción con entorno local |
| `git diff --check` | aprobado |

Integración usa Auth, Postgres y Storage locales reales, con sustitución de las
factorías de cliente para representar sesiones admin, anon y no-admin. Comprueba
bytes originales, caducidad firmada, cruce de proyecto, propósito financiero,
exclusión del listado y estado de operación pendiente. Las pruebas unitarias
cubren además errores de consulta, ausencia de evento, booleanos, opciones,
respuestas históricas y ramas condicionales.

E2E Chromium verifica proyectos legacy y catálogo: consulta, miniatura real,
apertura y descarga de originales, acceso anónimo denegado, teclado hasta
corrección y respuestas intactas. Capturas a 390×844 y escritorio; se comprobó
que no hay desbordamiento horizontal a 390 px. No representa Safari/iOS físico.

- [Catálogo escritorio](catalog-information-desktop.png)
- [Catálogo móvil](catalog-information-mobile.png)
- [Legacy escritorio](legacy-information-desktop.png)
- [Legacy móvil](legacy-information-mobile.png)

La primera ejecución contra el stack preexistente `novi` dio 216 pruebas
aprobadas y 14 fallidas; faltaba, entre otros contratos, la función
`reserve_project_asset_upload` en su schema cache. Se creó `novi72` en
`127.0.0.1:55361`, desde las migraciones actuales, sin alterar ese stack.
`.env.test.local` contiene solo configuración local y no se versiona.

Sin nuevas migraciones, cambios de RLS, dependencias ni despliegue. No se verificó
CI, preview ni producción. Al terminar se detuvo exclusivamente `novi72`, con
backup; se conservaron los servicios que estaban activos antes de esta sesión.
Posteriormente, a petición del usuario, se reactivaron `novi72` y el servidor
de desarrollo en `http://127.0.0.1:3000`; ambos quedan encendidos para revisión.

Rollback: retirar la nueva lectura de Contenido y su loader/modelo; restaurar la
presentación anterior de los tabs. Retirar la ruta y acción de originales y los
cambios de miniaturas/error del listado. No hay datos que migrar ni deshacer.
