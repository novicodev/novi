# #286 — WhatsApp handoff y operación mínima

Base: `origin/main c482ccb`, incluye #285 / PR #287. Worktree aislado `codex/286-whatsapp-handoff`. Todos los datos de prueba son ficticios.

## Resultado

Confirmación sólo desde la fila devuelta por persistencia. Referencia, cotización y mensaje conservan evidencia original en retry y carrera de inserción, sin consultar precios actuales para reconstruir históricos. El CTA principal se abre sólo por elección del usuario y excluye contacto, notas, assets y token. Sin destino válido sigue disponible la solicitud y el seguimiento por el canal elegido.

Admin muestra evidencia histórica, contacto/evento/fecha, estado y origen existente, e inicializa una única selección de cierre desde snapshot. Se conservan correcciones y ajuste de precio con motivo. Los históricos sin snapshot indican Por confirmar. Pedido/pagos/activación se gestionan desde el proyecto existente.

Sin migraciones, tablas, nuevos pagos, checkout ni cambios del onboarding. Sólo se actualizó el fixture E2E de onboarding para enviar el snapshot que la confirmación ya exige; no se relajó ningún gate.

## Validación local

Stack existente actualizado de #285: `http://127.0.0.1:55361`, DB 55362, migration tip `20261007194033`. `.env.test.local` con credenciales locales; `pnpm seed:admin` pasó. No reset ni migraciones. No mensajes reales.

| Comando | Resultado |
|---|---|
| `pnpm lint` | Pasa, 0 errores; 13 advertencias preexistentes |
| `pnpm typecheck` | Pasa |
| `pnpm test` | 167 archivos, 1360 tests pasan |
| `pnpm build` | Pasa en el webServer de Playwright, con entorno local inyectado |
| `pnpm test:integration tests/integration/request-handoff-flow.test.ts tests/integration/request-commercial-snapshot.test.ts tests/integration/base-addons-activation.test.ts tests/integration/manual-payment-registration.test.ts` | 4 archivos, 18 tests pasan |
| `pnpm test:e2e e2e/request-whatsapp-handoff.spec.ts e2e/base-addons-request.spec.ts e2e/payments-journey.spec.ts e2e/production-onboarding.spec.ts --workers=2` | 7 tests pasan sin retries en la pasada final; build nuevo + start en 3100 |
| `git diff --check` | Pasa |

Unit: codificación de acentos y `&/+`, nombres y precios históricos, base/legacy, destino ausente/inválido, referencia devuelta por DB, retry/race, aislamiento de PII, confirmación sin número, admin sin snapshot, precarga y motivo de ajuste por precio histórico.

Integración: submit público → revisión admin → pedido sin acceso/grants → pago manual con comprobante privado → bloqueo por pago insuficiente → anticipo suficiente → activación concurrente idempotente → devolución de pago bloquea readiness. Se verifican además pago completo, gates de emisión/rotación, revisión comercial y RPC/RLS existentes. Sin número, la fila y evidencia persisten igualmente.

E2E: éxito/CTA y URL inspeccionada sin pulsarla, resumen persistido, admin/calificación/precarga/cierre, pago manual, activación bloqueada antes del pago, `/start` accesible después y onboarding de cinco pasos completo. Regresión de configuración/precio cambiado y corrección de pago con auditoría. QA 390/1440: sin overflow, CTA ≥44 px, sin errores JavaScript en el recorrido nuevo. Capturas revisadas visualmente.

## Capturas

- [Éxito 390 px](286-whatsapp-handoff/success-390.png)
- [Éxito 1440 px](286-whatsapp-handoff/success-1440.png)
- [Admin 390 px](286-whatsapp-handoff/admin-390.png)
- [Admin 1440 px](286-whatsapp-handoff/admin-1440.png)

## Límites y despliegue

Configuración de `NEXT_PUBLIC_WHATSAPP_NUMBER=573244196436` en producción a cargo del propietario, según su instrucción. Formato validado; existencia/titularidad de cuenta y recepción de mensajes no se prueban. Redeploy después de configurar la variable pública. No se modificó producción ni se ejecutó un recorrido en el dominio público. CI y preview se reportan aparte en el PR. Rollback de este cambio: revertir código/docs compatibles con el snapshot de #285; evidencia, pedidos y pagos permanecen intactos.
