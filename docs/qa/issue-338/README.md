# #338 — Elegibilidad comercial de diseño y evento

Implementación local sobre `origin/main` `85ac719`, rama
`codex/338-design-eligibility`. Sin migración ni cambios alojados.

## Resultado reproducido

- Matriz completa familia/variante/evento contra `requestEnabled` y `requestEventTypes`; ausencia de flag conserva habilitación y lista vacía rechaza.
- Action pública rechaza Luz, XV+boda y variante ajena antes de insertar; cero solicitudes/clientes nuevos en fixtures negativos.
- Cierre consulta evento de solicitud/intake persistidos; un snapshot histórico no permite un cierre nuevo incompatible.
- Replay público recupera referencia/snapshot originales; replay de pedido cerrado funciona después de deshabilitar catálogo; cambios de variante se rechazan.
- Concurrencia real: una solicitud y una jerarquía; conflicto único ajeno conserva regresión unitaria.
- Navegador: payloads manipulados de evento y Luz rechazados, corrección aceptada, histórico NULL conservado y cierre incompatible bloqueado.
- Recorridos existentes Novi/Astro con pago y activación a 390/1440 px conservados.

## Comandos y evidencia

| Comando | Resultado |
| --- | --- |
| `pnpm test src/lib/validation/service-request.test.ts src/lib/actions/service-requests.test.ts` antes del fix | RED: 3 fallos nuevos, 38 pasan |
| `pnpm test --maxWorkers=2` | 213 archivos, 1747 pruebas pasan |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi338-local pnpm test:integration --maxWorkers=2` | 44 archivos, 252 pruebas pasan |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi338-local pnpm test:integration tests/integration/design-eligibility.test.ts --maxWorkers=2` | 6 pasan tras ampliar replay de cierre deshabilitado |
| `pnpm test:e2e e2e/design-eligibility.spec.ts e2e/request-design-handoff.spec.ts e2e/request-whatsapp-handoff.spec.ts --workers=2` | 6 pasan; 3 fallos de harness corregidos (locator de alert ambiguo y hash de fixture inválido) |
| `pnpm test:e2e e2e/design-eligibility.spec.ts --workers=2` | 4 pasan; junto a los 5 recorridos existentes anteriores cubren los 9 escenarios |
| `pnpm build` | Pasa mediante webServer Playwright (`pnpm build && pnpm start`), con entorno local inyectado |
| `pnpm typecheck` | Pasa |
| `pnpm lint` | 0 errores, 13 warnings en archivos no modificados |
| `git diff --check` | Pasa |

El primer intento E2E no abrió navegador por faltar Chromium 1234; se instaló
con `pnpm exec playwright install chromium` antes de los resultados anteriores.
Supabase sintético aislado `novi338`, API `127.0.0.1:55341`, preparado con
`.env.test.local` desde `supabase status` y `pnpm seed:admin`. Se detuvo al finalizar,
preservando datos y stacks preexistentes. No se verificó CI remoto ni producción.

## Límite y reversión

La matriz canónica vive en TypeScript; la RPC de cierre es service-only y recibe
la revisión comprobada por la action. No se modifica ni se duplica el catálogo en SQL.
El catálogo no acredita receta Novi ni decide captación pending de #278.
Ver [ADR 0034](../../adr/0034-commercial-delivery-destination.md).
