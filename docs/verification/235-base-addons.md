# Verificación de #235

Fecha: 2026-10-01. Rama aislada `codex/235-base-addons-activation`, desde `origin/main` (`81b73ef`); cambios locales originales preservados. No se ejecutaron migraciones en producción ni se fusionó la entrega.

## Resultados

| Comando / comprobación | Resultado |
|---|---|
| `pnpm lint` | PASS; 0 errores, 13 warnings existentes |
| `pnpm typecheck` | PASS |
| `pnpm test` | PASS; 154 suites, 1233 pruebas |
| `pnpm build` | PASS; build de producción |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi235-check pnpm test:integration` | PASS; 28 suites, 168 pruebas, sin skips |
| `pnpm test:e2e e2e/base-addons-request.spec.ts e2e/production-onboarding.spec.ts e2e/request-intake.spec.ts e2e/request-design-handoff.spec.ts e2e/admin-guests.spec.ts e2e/public-invitation-token.spec.ts e2e/payments-journey.spec.ts --workers=1 --retries=0` | PASS; 17 pruebas |
| Nueva migración sobre historial previo en stack vacío aislado | PASS; todas las migraciones previas y #235 aplicadas localmente |
| `node scripts/verify-base-addons-backfill.mjs before /tmp/novi235-check /tmp/235-check-before.json` → migración → `after` | PASS; siete proyectos intactos, cuatro pares de grants acreditados, cero pagos fabricados, organizador independiente conservado |
| `supabase db advisors --local --workdir /tmp/novi235-check --type security --level error` | PASS; sin issues |
| Preflight de sólo lectura contra stack local | PASS; admite tablas nuevas ausentes según historial |
| `git diff --check` | PASS |

Todos los tests con datos reales de DB usaron stacks aislados locales 553xx. El stack compartido tenía objetos más recientes que su historial registrado: no se reseteó ni se reparó su historial. Se añadieron guards para que las pruebas SQL usen la misma API/DB configurada.

Una primera ejecución del E2E de pagos encontró una aserción global ambigua (`Parcial`) mientras había varios fixtures. Se acotó al artículo del proyecto propio; Una ejecución paralela posterior tuvo cuatro timeouts locales mientras coexistían varios stacks. Se detuvieron los stacks auxiliares y se ejecutó el recorrido en serie. Una repetición sobre el stack acumulado (293 fixtures) encontró la señal financiera existente «No disponible» en la lista administrativa; el registro, corrección y comprobante del pago sí pasaron. La ejecución final serial se realizó sobre el stack aislado recién migrado y pasó sin reintentos. No se atribuye ese fallo a una causa de aplicación confirmada. El browser headless que faltaba se instaló en la caché de Playwright, sin cambiar dependencias del repositorio.

Una prueba existente de actividad de tareas asumía orden cronológico sin pedirlo a la DB. Se añadió orden explícito por `occurred_at` y comprobación del error de lectura; la integración completa pasó después del ajuste.

## Cobertura funcional

- Cielo floral + Música + Sobre: configuración, resumen de lectura, copy de valor pendiente/no pago, envío, addons/diseño persistidos; ausencia de proyecto, paquete, intake y acceso.
- Variantes existentes y URLs anteriores; selección base; addons desconocidos/duplicados rechazados; marcador de navegación sin permisos.
- Selección solicitada distinta de final, confirmación sin grants/acceso y proyectos Shared Runtime sin paquete/template.
- Anticipo suficiente, total requerido cuando depósito NULL, insuficiencia, excepción con motivo/actor/fecha, revisiones obsoletas y doble activación concurrente.
- Corrección concurrente de pago/activación, reembolso bloqueando acceso/rotación, y rechazo de exenciones históricas fabricadas o excepciones sin actor.
- Grants internos auditados, incompatibilidad explícita WhatsApp/Novi y dependencia de gestión de invitados.
- Campos/uploads/gallery/delete sujetos a grants; consentimiento, descripción, aislamiento, principal única; finalizar sin brief ni publicación automática.
- Transferencia legacy de hechos/paths/token tras pago; snapshots ficticios de los siete casos y cuenta independiente.
- Invitados, RPC público tokenizado, RLS de organizadores, pago manual/comprobante/corrección y señales financieras.

## Revisión visual a 390 y 1440 px

Se revisaron configuración, solicitud, confirmación/activación administrativa y revisión privada. Los slugs largos del nuevo proyecto se ajustan al ancho móvil; no hay overflow horizontal del documento en el recorrido comprobado. El stepper/nav administrativos conservan su scroll local. No cambiaron las demos, sus assets ni los deployments históricos.

| Superficie | 390 px | 1440 px |
|---|---|---|
| Configuración | [Captura](235/configuration-390.png) | [Captura](235/configuration-1440.png) |
| Solicitud mínima | [Captura](235/request-390.png) | [Captura](235/request-1440.png) |
| Alcance administrativo | [Captura](235/admin-scope-390.png) | [Captura](235/admin-scope-1440.png) |
| Activación administrativa | [Captura](235/admin-activation-390.png) | [Captura](235/admin-activation-1440.png) |
| Revisión privada | [Captura](235/revision-390.png) | [Captura](235/revision-1440.png) |

Capturas y datos son ficticios/locales. Los thumbnails reutilizan los assets del catálogo; no se añadieron assets comerciales ni se alteraron licencias o EXIF de invitaciones.

La limitación de la señal financiera con cientos de fixtures quedó registrada, sin ampliar esta entrega con cambios en la consulta administrativa de pagos.

## Pendiente de despliegue

El inventario y snapshot real de producción siguen pendientes: la exportación de Vercel ocultó credenciales sensibles y no proporcionó conexión de lectura usable. Las categorías de siete proyectos provienen de la auditoría indicada por el propietario, no de una verificación live en esta rama. Revisar IDs/slugs/backfill y toda la cola de migraciones según [runbook](../base-addons-activation.md) antes de aplicar cambios en producción. CI, preview, dominio público y despliegue se verifican por separado; los resultados locales no los acreditan.
