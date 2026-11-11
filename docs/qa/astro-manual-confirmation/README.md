# Confirmación manual Astro — evidencia local

Rama `codex/astro-manual-confirmation`, basada en el PR #349 (`da8530c`)
para conservar la elegibilidad comercial del #338. El PR se dirige a esa rama;
requiere integrar #349 antes de retargetear a main.

## Contrato y cobertura

- Astro base y con música/galería sin variante ni evidencia; ausencia se guarda como `variant: null`.
- Variante explícita e histórica con `availabilityEvidence` conservadas; snapshots y reintentos inmutables.
- Novi rechaza variante/receta ausente o incompatible y addons sin soporte; SQL y TypeScript mantienen el mismo gate Novi.
- Cierre Astro concurrente crea una jerarquía, sin grants ni acceso. NULL explícito no reinterpreta una variante histórica.
- Solicitudes/eventos incompatibles y Luz deshabilitada conservan los gates #338.
- Navegador: Astro sin variante a 390 px y variante elegida a 1440 px → pago manual → activación explícita → grants/onboarding; recorrido Novi conservado.

## Persistencia y seguridad

Nueva migración `20261111224346_simplify_manual_astro_confirmation.sql`:
solo reemplaza el helper privado; no cambia tablas, RPC, triggers ni históricos.
Probada con `supabase migration up --local` y verificada en `migration list --local`.
Helper `SECURITY INVOKER`, `search_path=''`, execute anon/authenticated=false,
service_role=true. Advisors locales: cinco warnings preexistentes (cuatro funciones
sin search_path fijo y policy de susana_songs); ninguno afecta al helper cambiado.

Stack sintético aislado: `novi-astro-confirmation`, API `127.0.0.1:55351`, DB
`55352`; `.env.test.local` desde `supabase status` y `pnpm seed:admin`.
La iteración SQL usó psql local tras la limitación de múltiples sentencias de
`supabase db query`. El diff automático pg-delta de `novi_private` no detectó
el cambio de cuerpo; se revisó y aplicó el SQL explícito creado con
`supabase migration new`. No se usaron credenciales alojadas.

Ver [ADR 0034](../../adr/0034-commercial-delivery-destination.md) para decisiones,
orden de despliegue y reversión. No se ha desplegado ni aplicado en producción.

## Validación final

| Comando | Resultado |
| --- | --- |
| `pnpm test src/lib/commercial/astro-confirmation.test.ts` contra contrato previo | RED: 2 rechazos de variante ausente; 3 pruebas pasan |
| `pnpm test --maxWorkers=2` | 214 archivos, 1752 pruebas pasan |
| `NOVI_TEST_SUPABASE_WORKDIR=/home/emflocar/Data/local/novi-astro-confirmation pnpm test:integration --maxWorkers=2` | 44 archivos, 257 pruebas pasan |
| Misma variable + `pnpm test:integration tests/integration/commercial-delivery.test.ts tests/integration/design-eligibility.test.ts --maxWorkers=2` | 19 pasan después de aplicar la migración final |
| `pnpm test:e2e e2e/base-addons-request.spec.ts e2e/request-whatsapp-handoff.spec.ts e2e/design-eligibility.spec.ts --workers=2` | 12 pasan sobre build de producción; incluye Astro sin variante, pago, activación y grants |
| `pnpm build` | Pasa dentro de `webServer` Playwright (`pnpm build && pnpm start`), con entorno local inyectado |
| `pnpm lint` | 0 errores, 13 warnings en archivos no modificados |
| `pnpm typecheck` / `git diff --check` | Pasan |

La primera ejecución E2E detectó el grupo de destino/variante sin altura al
cambiar a Astro a 390 px. Se reprodujo en DOM real y se corrigió delimitando la
identidad del grupo por destino (`key={destination}`); conserva valores
controlados y remonta únicamente esos controles al cambiar modo. El recorrido
focalizado y los 12 escenarios finales pasan sin forzar controles invisibles.
Next registró una cancelación de stream durante navegación; ninguna excepción
de página y los assertions de los recorridos completos pasan.

Capturas sintéticas: [antes, evidencia histórica #336](../issue-336/close-astro.png),
[después 390 px](after-390.png), [después 1440 px](after-1440.png).
La referencia anterior usa otro fixture; no constituye una comparación píxel a píxel.

Limpieza: stack `novi-astro-confirmation` detenido conservando datos; servidor
E2E cerrado. Se preservan el dev :3000 y Supabase `novi338` solicitados previamente,
y todos los contenedores preexistentes. Estos continúan mostrando #349, no este
correctivo; ninguna migración se aplicó a ese entorno ni a producción.
