# Tasks: novi-test-safety-net

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | PR1 ~220–320 + PR2 ~250–380 + PR3 ~280–420 = **~750–1120 total** (+ lockfile esperado aparte) |
| Total vs 400 budget | Total ≈1.9–2.8× over; cada slice ≤400 individual (PR3 borde superior 420 → contingencia: partir `storage-policies` a un PR3b) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1 infraestructura → PR2 E2E flujo crítico → PR3 suite integración |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main (PR1 base main; PR2 base PR1; PR3 base PR2) |

```text
Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High
```

> **Opción A recomendada (ya surfaced al usuario)**: 3 PRs stacked-to-main. **Decision needed before apply: Yes** — el orquestador debe confirmar la estrategia con el usuario antes de sdd-apply PR1. Costo navegadores menor al forecast original: Chromium `chromium-1223` YA cacheado localmente (doc-review §3.3).

### Doc-Review Fixes → Slices (§6)

| # | Fix | Owner |
|---|-----|-------|
| 1 | README Testing L115–124: comandos nuevos + advertencia env local-only; puntero stale L123 reemplazado; L122 `strict_tdd:false`→`true`; lead puertos 553xx; advertencia `pnpm build && pnpm start` manual; explicación etiquetas characterization; contrato testids | PR1 (task 1.10) |
| 2 | README Getting Started: stack CLI local obligatorio para integración + puertos propios | PR1 (task 1.10) |
| 3 | `openspec/config.yaml`: context L8, reason_strict_tdd L13, `testing.layers.{e2e,integration}` → available:true con tools REALES (playwright e2e; vitest+supabase-js contra stack local; msw/@testing-library siguen ausentes) | **EN ARCHIVE, NO EN APPLY** — sdd-archive sync post-merge |
| 4 | *(opcional)* `features/invitations/README.md` Testing Notes: una línea hacia suites | PR1 si hay presupuesto |
| 5 | *(opcional)* `.env.example`: línea cruzada a plantilla de test | PR1 (task 1.10) |

### STRICT TDD (apply)

vitest es el runner (`pnpm test`). Código de producción NUEVO (`tests/helpers/test-env.ts`, `scripts/seed-admin.ts`, helpers) sigue **RED-GREEN-REFACTOR**: tarea RED primero, GREEN después. Los archivos de infraestructura de test EN SÍ (configs, specs e2e/integración, plantilla env) están exentos. **Todo PR termina verde en `pnpm lint && pnpm tsc --noEmit && pnpm test`.**

### Mapa de requisitos (spec test-safety-net)

R1 guard entorno · R2 comando separado/hermeticidad · R3 matriz DB real · R4 characterization CHAR-001/002 · R5 E2E flujo crítico + aislamiento/re-run · R6 seed idempotente. Escenarios citados por nombre abajo.

## Phase 1: PR1 — Infraestructura (base main, ~220–320 líneas)

Depende de nada. Orden interno: 1.2 → 1.3 → 1.4(R) → 1.5(G) → resto.

- [x] 1.1 `package.json` + `pnpm-lock.yaml`: devDep `@playwright/test` (justificada en proposal Dependencies); scripts `"test:e2e": "playwright test"`, `"test:integration": "vitest run --config tests/integration/vitest.config.ts"` (D5), `"seed:admin": "node scripts/seed-admin.ts"`. Verify: `pnpm install` OK; `git diff` solo esas zonas.
- [x] 1.2 `supabase/config.toml` (D1): `[api] 55321`, `[db] 55322`, shadow 55320, `[studio] 55323`, `[local_smtp] 55324`, `[analytics] 55327`, `[edge_runtime].inspector_port 8283`; `auth.site_url` + `additional_redirect_urls` → `http://127.0.0.1:3100`. Acceptance (R1 cero interferencia): `supabase start` convive con hidrohuertos-app sin choque; `supabase status` reporta API :55321. Verify manual: `supabase status`.
- [x] 1.3 Crear `.env.test.local.example` (D3): `SUPABASE_URL=http://127.0.0.1:55321`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD`, `BASE_URL=http://127.0.0.1:3100` + comentario de dónde sacar las well-known keys (`supabase status`). El real `.env.test.local` ya está gitignoreado (L21) — verificar `git check-ignore -v .env.test.local`.
- [x] 1.4 RED: `tests/helpers/test-env.test.ts` — casos: host válido procede (R1 *Correct stack proceeds*); marcador ausente aborta citando identidad (R1 *Foreign project aborted*); URL no-local aborta y `.env.local` jamás leída (R1 *Non-local URL aborted*). Verify: `pnpm test` muestra esos casos fallando.
- [x] 1.5 GREEN: `tests/helpers/test-env.ts` (D2/D3): parser fs ≈15 líneas que SOLO lee `.env.test.local`; `assertLocalNoviStack(env): Promise<void>` — paso 1 host ∈ {127.0.0.1, localhost, ::1}, paso 2 sondas REST service-key: `GET /rest/v1/service_requests?select=id&limit=1` Y bucket `invitation-assets` presente en `GET /storage/v1/bucket`; fallo cualquiera lanza `GuardError` nombrando el check. Verify: `pnpm test` verde (Success Criteria #3).
- [x] 1.6 Crear `playwright.config.ts` (D6): `testDir:"e2e/"`, proyecto único `chromium`, webServer `command:"pnpm build && pnpm start"`, `port:3100`, `reuseExistingServer:true`, `env:{...process.env, ...testEnv}` (precedencia proceso>archivos hornea localhost en build Y start — D3), `retries:1`, `trace:"retain-on-failure"`, `screenshot:"only-on-failure"`, video off, `baseURL = BASE_URL`.
- [x] 1.7 Modificar `vitest.config.ts` raíz: `exclude:["tests/integration/**"]` — hermeticidad obligatoria (R2 *Unit run stays hermetic*; public-landing L205). Verify: `pnpm test` verde SIN docker ni stack.
- [x] 1.8 Crear `scripts/seed-admin.ts` (D4): Node ≥26 strip-types (sin tsx/ts-node); service_role → lookup por email (`auth.admin.listUsers`) → inexistente: `createUser({email_confirm:true,password})`; siempre `updateUser({app_metadata:{role:"admin"},password})`. RED-GREEN unitario previo sobre pureza del upsert (lookup+upsert, mocks patrón casa). Acceptance (R6 *Seed rerun safe*): segunda ejecución termina OK sin duplicados. Verify: `node scripts/seed-admin.ts && node scripts/seed-admin.ts` tras stack arriba; `pnpm test`.
- [x] 1.9 Smoke E2E mínimo `e2e/smoke.spec.ts`: anónimo carga `/` → 200 y contenido landing (valida harness completo guard+build+start+Chromium). Verify: `supabase start` + seed + `pnpm test:e2e` verde.
- [x] 1.10 Doc-fixes #1+#2+#5 (+#4 si presupuesto) en `README.md`: sección Testing reescrita — comandos `test:e2e`/`test:integration`/seed + prerequisito `supabase start` local; advertencia env LOCAL-ONLY (127.0.0.1/localhost; JAMÁS `.env.local` — apunta al proyecto hosteado con service keys); corregir L122 `strict_tdd: false`→`true`; reemplazar puntero stale L123 (change archivado) por los comandos reales; lead de puertos 553xx; advertencia de que el webServer corre `pnpm build && pnpm start` manualmente si se usa `--debug`/reuse; explicación de etiquetas `@characterization` (D8) con tabla espejo CHAR-001/002; contrato de testids `editor-shell`/`toast-message` (D7); Getting Started: stack CLI local obligatorio para integración + puertos propios 553xx; línea cruzada en `.env.example`.
- [x] 1.11 GATE PR1: `pnpm lint && pnpm tsc --noEmit && pnpm test` verde (sin docker); smoke e2e verde con stack arriba; `supabase stop` restaura silencio.

## Phase 2: PR2 — E2E flujo crítico (base PR1 branch, ~250–380 líneas)

Depende de PR1 (config, seed, harness).

- [x] 2.1 Testids mínimos (D7, únicos cambios de producto): `(admin)/.../EditorClientWrapper.tsx` raíz `data-testid="editor-shell"`; contenedor del toast autodestructivo `data-testid="toast-message"`. Cero en `CreateEventButton`. Verify: `grep -rn "data-testid" src/ | wc -l` == 2.
- [x] 2.2 Helper de sesión E2E `e2e/helpers/auth.ts`: login REAL vía `/login` con credenciales del admin sembrado (inyección de cookies descartada, D4).
- [x] 2.3 Spec crear→editar→guardar→publicar (R5): título `E2E-{runId}-{caso}` con `runId = Date.now().toString(36)` (D9); espera de montaje por `editor-shell`; aserciones de toast por texto DENTRO de `toast-message` sin carrera; Publicar habilitado solo tras guardar (gating).
- [x] 2.4 Spec aislamiento draft/público + 404 (R5 *Published isolation and 404*): modificar draft DESPUÉS de publicar → anónimo en `/{slug}` ve lo publicado ANTERIOR (no borrador); slug nunca publicado → 404 anónimo.
- [x] 2.5 Spec re-run isolation (R5 *Suite green twice*): correr la suite DOS veces seguidas sin choque UNIQUE ni residuos (slugs únicos por run, D9; sin teardown destructivo entre corridas).
- [x] 2.6 Characterization capa E2E (R4, D8): CHAR-002 (anónimo abre el shell del editor de evento publicado y recibe `draft_config`) como spec etiquetado con bloque cabecera greppable `@characterization` citando change absorbente futuro. CHAR-001 vive en PR3 (capa integración).
- [x] 2.7 Colisión de slug (public-invitation L107, D10): dos creaciones con mismo título → la segunda da URL pública distinta (sufijo) O mensaje `SLUG_TAKEN` visible; el caso acepta cualquiera de las dos vías especificadas. **Fallback honesto**: si NINGUNA vía es observable en UI al aplicar, NO fingir el caso — registrar aquí la deferral explícita (amend de este tasks.md citando el intento y el porqué), como exige el spec ("deferencia MUST constar en tasks"). → **Vía observada**: `createEvent` devuelve `SLUG_TAKEN` y el UI muestra "Slug already taken" (error inline). Sin deferral.
- [x] 2.8 GATE PR2: `pnpm lint && pnpm tsc --noEmit && pnpm test` verde; `pnpm test:e2e` verde DOS corridas contra prod-build; diff de producto limitado a los 2 testids.

## Phase 3: PR3 — Suite integración RLS/Storage/filas (base PR2 branch, ~280–420 líneas)

Depende de PR1 (helper/guard, config, seed) — independiente de PR2 salvo orden de cadena.

- [ ] 3.1 Crear `tests/integration/vitest.config.ts` (D5): `include:["tests/integration/**/*.test.ts"]`, `environment:"node"`, setupFiles cargan `.env.test.local` vía `tests/helpers/test-env.ts` y corren `assertLocalNoviStack` ANTES de toda suite. Verify: sin stack, `pnpm test:integration` falla rápido con mensaje accionable del guard (NO bootea docker).
- [ ] 3.2 `rls-matrix.test.ts` (R3 *Matrix enforced by policy name*, ancla POR NOMBRE — nunca conteos): `events` — anon lee published ✅ / draft ❌ / muta ❌; authenticated-sin-rol ❌; admin CRUD ✅; policies citadas: `events public can read published only`, `events authenticated admin all`.
- [ ] 3.3 `storage-policies.test.ts` (R3): bucket `invitation-assets` — anon upload ❌, admin ✅; policies `invitation-assets authenticated admin {insert,update,delete}`; archivos generados como buffers en memoria (sin avatar sembrado, D4).
- [ ] 3.4 `draft-config-rows.test.ts` (R3 *Draft save verifies affected rows* + CHAR-001): `updateDraftConfig` con draft válido para id existente verifica ≥1 fila realmente afectada; con id INEXISTENTE retorna success → **CHAR-001 pinned** con bloque `@characterization` (D8) citando el fix futuro.
- [ ] 3.5 `publish-atomicity.test.ts` (R3): tras publish, `published_config` == `draft_config` (fila completa).
- [ ] 3.6 `characterization.test.ts` (R4 *Current behavior pinned*): concentra/etiqueta CHAR-001 y CHAR-002 (referencia cruzada al spec E2E de PR2); tabla espejo ID→descripción ya en README (1.10). Verify: `grep -rn "@characterization" tests/` encuentra ambos IDs.
- [ ] 3.7 GATE PR3 (y del change): con `supabase start` + seed → `pnpm test:integration` verde; SIN docker/stack → `pnpm test` sigue verde hermético (R2 ambos escenarios); `pnpm lint && pnpm tsc --noEmit` verde. Éxito total = Success Criteria del proposal completados.

## Rollback Notes (todo aditivo; revertir PR3→PR1)

- **PR1**: revert restaura `package.json`/lockfile (quita devDep+scripts), `config.toml` vuelve a 543xx, elimina configs/plantillas/helper/seed/smoke y el edit de README. Sin migraciones ni esquema/RLS tocados.
- **PR2**: revert quita `e2e/**`, helpers de sesión y los 2 `data-testid` inertes (producto vuelve byte-idéntico salvo eso).
- **PR3**: revert elimina `tests/integration/**` y su config; el exclude añadido en PR1 ya no excluye nada. El stack local se descarta con `supabase stop`; residuos de datos con `supabase db reset`.

## Notas de dependencia

1.2 → todo runtime · 1.3 → 1.4/1.5/1.6 · 1.4(RED) → 1.5(GREEN) · 1.5 → 1.6, 1.8, 3.1 · 1.7 → 3.x (hermeticidad) · 1.8 → 2.2, suites admin de 3.x · 2.1 → 2.3/2.4 · 2.7 puede deferirse honestamente sin bloquear el gate (con constancia aquí).
