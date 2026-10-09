# Verificación #236 — 2026-10-07 / 2026-10-08

Base aislada: origin/main `9526edd` (PR #288 integrado). Rama `codex/236-commercial-analytics`. El checkout principal y sus cambios locales permanecen intactos. Contrato comercial aprobado por el propietario antes de implementar.

## Resultados

| Comando / comprobación | Resultado |
|---|---|
| `pnpm lint` | PASS: 0 errores, 13 warnings preexistentes en archivos ajenos al cambio |
| `pnpm typecheck` | PASS |
| `pnpm test` | PASS: 173 suites, 1.385 tests |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-236-stack pnpm test:integration` | PASS: 33 suites, 182 tests |
| `NEXT_PUBLIC_META_PIXEL_ID=12345 NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-236-stack pnpm exec playwright test e2e/commercial-analytics.spec.ts e2e/request-whatsapp-handoff.spec.ts` | PASS: 3 journeys, incluye nuevo production build mediante harness |
| Revalidación sin Astro: Playwright `e2e/commercial-analytics.spec.ts` | PASS: 1 journey entrando directamente a configuración en Novi, con nuevo production build |
| Migración completa en stack fresco / ensayo final transaccional | PASS: estructura, triggers, constraints y grants; RLS activado; anon/auth sin acceso al sink; RPC de recuperación service-only |
| `supabase db advisors --local --workdir /tmp/novi-236-stack --type all --fail-on error` | PASS: 0 errores, 23 warnings de objetos existentes; ningún hallazgo en analytics |
| `git diff --check` | PASS |


## Cobertura relevante

- Allowlist de eventos/campos, IDs de catálogo/addons, rechazo de PII y eventos financieros desde HTTP público; límites/origen/rate limit y stripping de IDs publicitarios sin consentimiento.
- Primer contacto, dos campañas aisladas, ausencia NULL, cookie publicitaria válida/revocada, recuperación de cola browser con UUID original.
- Solicitud concurrente/retry: una fila, snapshot y SubmitRequest originales. Lead mock tras éxito con UUID persistido. WhatsApp solo por clic explícito; no mensaje real.
- Pagos manuales reales de fixtures por RPC autorizado, parciales concurrentes, corrección/refund y regularización: varios PaymentConfirmed y una OrderConverted congelada.
- Política de anticipo y pago completo; precio corregido explícitamente diferente de cotización. UUID de conversión coincide con evidencia persistida del owner.
- Falla forzada del sink en transacción local: pago/conversión persisten y se recuperan una vez; rollback retira el trigger de falla y la escritura del fixture.
- E2E 390/1440: dos pagos de 10.000 y 24.900 sobre pedido de 69.800. Primero no convierte; segundo convierte por 34.900. Activación y onboarding siguen funcionando.
- E2E de campaña → configurar en Novi → solicitud → WhatsApp, Pixel mock y admin con atribución visible.

## Capturas y revisión visual

Fixtures exclusivamente sintéticos; ningún cliente real. Atribución visible y sin overflow horizontal en [390 px](236/admin-attribution-390.png) y [1440 px](236/admin-attribution-1440.png).

## Límites de entrega

No se aplicó migración de producción ni se publicaron Next/demos/clientes. CI, Vercel y rutas públicas no se verificaron en esta rama. La migración requiere revisión humana y despliegue coordinado. Por decisión del propietario se omiten los cambios y pruebas de Astro; el handoff de atribución desde una entrada directa a demo queda pendiente.

Meta Lead fue verificado con adaptador configurado y mock consentido, sin llamadas publicitarias reales. Pixel real/consentimiento real quedan pendientes de configuración y QA publicitario. CAPI Lead/Purchase está implementada y validada con HTTP mock y cola real local. No está activada: faltan confirmar el dataset en Meta, token, desplegar el cron diario y validar Fluid Compute, además de QA en Meta Test Events. La expiración de atribución requiere invocar el RPC de mantenimiento documentado; no se instaló un scheduler.

## Ampliación CAPI — 2026-10-08

- Migración `20261009005410_meta_capi_delivery.sql` ejecutada en ambos stacks locales aislados; ningún cambio de producción.
- Cola persistente privada, claims concurrentes disjuntos, recuperación de leases vencidos, rechazo de acknowledgements antiguos, aceptación/reintentos y omisión de consentimiento retirado.
- Purchase desde pago real de fixture: importe congelado 55.000 COP, UUID canónico. Lead comparte ID con Pixel, URL canónica y user-agent original. No envíos reales a Meta.
- Autorización del endpoint cron y acceso anon/authenticated rechazados. Credenciales fuera de URL, payloads/errores crudos no se registran. Test Events y live usan destinos separados.
- CAPI está deshabilitada por defecto. Dominio invitanovi.com y plan Hobby confirmados por el propietario; cron diario preparado en vercel.json, sin desplegar. Se requiere Fluid Compute para maxDuration=120 s.

### Configuración remota autorizada — 2026-10-08

Se agregaron seis variables en Vercel Production de novi15/novi y se verificó su presencia con `vercel env ls production`. CRON_SECRET es Secret; META_CAPI_ENABLED=false. Token de Meta y código Test Events pendientes. Sin deployment, migración remota ni modificación de variables ajenas.
