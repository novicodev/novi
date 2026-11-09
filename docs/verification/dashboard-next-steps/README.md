# Próximos pasos administrativos — #345

El dashboard incorpora solicitudes calificadas pendientes de confirmar, faltantes para iniciar y formularios pendientes de habilitar. Cada recomendación abre la solicitud, Pagos o activación; navegar no registra pagos, emite accesos ni concede grants.

## Comportamiento verificado

| Evidencia | Resultado |
|---|---|
| Solicitud calificada sin proyecto | Pedido pendiente de confirmar; detalle de solicitud |
| Solicitud convertida sin vínculo | Por confirmar; revisión del vínculo |
| Solicitud vinculada, incluso con estado antiguo | No repite confirmación |
| Total 100.000, anticipo 50.000, confirmado 20.000 | Faltan 30.000 para iniciar; Pagos |
| Anticipo suficiente, sin acceso, predicado vigente verdadero | Habilitación pendiente; activación explícita |
| Acceso activo/completado/revocado con condición vigente satisfecha | No recomienda emitir acceso nuevamente |
| Excepción válida / acceso histórico preexistente | No presenta una excepción como pago recibido |
| Datos incompletos, cancelación, errores o carga parcial | Por confirmar/No disponible y revisión o reintento |
| Bloqueo comercial conocido | Sustituye espera/listo para diseñar en Próximos pasos |
| Más de cinco recomendaciones | Mantiene orden por antigüedad y ofrece ver todas en la misma sección |

Las lecturas requieren `requireAdminGate` antes del cliente privilegiado. Se reutilizan los resúmenes de pagos confirmados y `onboarding_commercial_ready`; su respuesta no sustituye la revalidación del destino. Las lecturas comerciales usan lotes de hasta 500 proyectos y hasta diez predicados concurrentes. No se filtra por renderer o receta React.

Los enlaces `?tab=pagos` sobreviven a la recarga; `?tab=resumen#activacion` abre la sección correspondiente. La carga inicial de Pagos expuso una diferencia de espacios de ICU entre Node y Chromium en «p. m.»; el historial normaliza esos espacios y tiene regresión unitaria y de navegador.

## Validación local — 2026-11-07

Base: `origin/main` en `06b8f2d`. Worktree: `/home/emflocar/Data/worktrees/novi-345`. Se reutilizó el stack **ya activo** `novi301`, API `http://127.0.0.1:55381`; `.env.test.local` y guard de identidad local. Se ejecutó `pnpm seed:admin`. No se leyó `.env.local` para preparar pruebas.

| Comando | Resultado |
|---|---|
| `pnpm lint` | 0 errores, 13 warnings preexistentes fuera de los cambios |
| `pnpm typecheck` | Correcto |
| `pnpm test --maxWorkers=2` | 209 archivos, 1.707 pruebas correctas |
| `pnpm test:integration tests/integration/dashboard-commercial-steps.test.ts` | 2 pruebas correctas: autorización real y lecturas sin emisión de accesos/grants |
| `pnpm test:e2e e2e/dashboard-next-steps.spec.ts --workers=1 --retries=0` | `pnpm build && pnpm start` correctos; 2 recorridos Chromium, 390/1440 px |
| `git diff --check` | Correcto |

E2E: dashboard → solicitud/Pagos/activación, recarga de Pagos sin errores React, bloqueo antes de diseño, espera/listo preexistentes, expansión mediante teclado, sin overflow horizontal y sin pagos/accesos adicionales. Fixtures comerciales eliminados en `finally`. La matriz unitaria cubre totales NULL/cero, anticipos NULL/50%/personalizados, pagos suficientes/insuficientes, saldo restante, cancelación, excepciones, históricos, estados de acceso, fallos, prioridad, límite visual y consultas truncadas.

Capturas con datos sintéticos locales: [móvil](dashboard-390.png), [escritorio](dashboard-1440.png). No se afirma validación de Safari/iOS físico ni producción.

## Operaciones y reversión

Sin migraciones, cambios de RLS/Storage, configuración productiva ni mutaciones comerciales. Revertir los commits de este issue retira recomendaciones, lectura comercial y navegación directa sin alterar datos. Las pruebas de la matriz acompañan sus funciones; las de lectura acompañan el gate y las consultas; las de presentación acompañan dashboard/navegación.

Los servidores de pruebas se detuvieron al terminar Playwright. No se iniciaron stacks Docker; se conservan los contenedores preexistentes, incluido `novi301`. CI y preview remotos se informan en el PR por separado de esta evidencia local. El propietario aceptó un único PR con excepción de tamaño (`size:exception`).

## Corrección de revisión del PR #348 — 2026-11-09

La validación financiera anterior devolvía un error único para el lote ante un pedido o pago inválido. El dashboard aplicaba ese error a cada proyecto y, además, usaba `commercialErrors.length` para suprimir todas las esperas y recomendaciones de diseño.

La lectura específica del dashboard devuelve resultados financieros por proyecto, reutilizando `toProjectPayment`, `normalizeCopAmount` y `calculateProjectPaymentSummary`. Mantiene dos consultas por lote; comprueba conteos exactos para no interpretar respuestas truncadas como ausencia de pagos. Los errores de transporte afectan únicamente a los proyectos cuya evidencia no pudo consultarse. `onboarding_commercial_ready` conserva su autoridad. Los contratos de las consultas financieras anteriores no cambian.

El dashboard reemplaza recomendaciones únicamente para los IDs afectados. Una respuesta comercial parcial conserva las filas disponibles y añade revisión para los IDs ausentes, además de aviso/reintento. Un fallo general conserva seguimiento de solicitudes y no presenta «Todo al día».

El PR #347 fue mergeado el 9 de noviembre (`bf1a928`); se incorporó mediante `3c7bcaf`. La resolución conserva `activationEvidence`, errores de carga, la sección `formulario-privado` y el ancla de activación de #348. No se modificaron reglas de activación ni mutaciones de pagos, grants o tokens.

Regresiones añadidas: lote mixto, pago inválido aislado, transporte y truncación financiera, espera y diseño junto a un proyecto con error y evidencia histórica incompleta en integración local. Los casos de anticipo suficiente, excepción y acceso existente siguen cubiertos por la matriz original. Las restricciones actuales de la base impiden moneda distinta de COP o proyecto sin pedido: esos datos inválidos se ensayan en pruebas unitarias, sin relajar constraints. En integración se usa un total histórico NULL.

Validación final de la corrección: `pnpm lint` (0 errores, 13 warnings preexistentes), `pnpm typecheck` correcto, `pnpm test --maxWorkers=2` (211 archivos, 1.731 pruebas), `pnpm test:integration tests/integration/dashboard-commercial-steps.test.ts` (3 pruebas) y `pnpm test:e2e e2e/dashboard-next-steps.spec.ts --workers=1 --retries=0` (build de producción y 2 recorridos Chromium correctos a 390/1440). Sin nuevos stacks; los servidores Playwright terminaron y los contenedores preexistentes permanecen activos.

Límite conocido: ante un fallo financiero de transporte o truncación no es posible atribuir datos omitidos a un único proyecto; se marca desconocido únicamente el lote afectado, sin asumir pagos cero ni suprimir trabajo validado fuera de él. No se añade recuperación recursiva ni N+1 financiero. No se hizo merge del PR #348 ni se tocó producción.
