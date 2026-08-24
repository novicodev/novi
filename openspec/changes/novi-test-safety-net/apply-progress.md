# Apply Progress: novi-test-safety-net

## Batch 1 — PR1 Infraestructura (2026-08-24)

**Branch**: `feat/test-safety-net-infra` (desde `main`, estrategia stacked-to-main; sin push ni PR — pendiente de confirmación del orquestador con el usuario).

### Tareas completadas (Phase 1 completa — 11/11)

- [x] 1.1 devDep `@playwright/test@1.62.1` + scripts `test:e2e` / `test:integration` / `seed:admin`. `pnpm install` OK; diff acotado a `package.json` + `pnpm-lock.yaml`.
- [x] 1.2 `supabase/config.toml`: puertos 553xx (api 55321, db 55322, shadow 55320, studio 55323, smtp 55324, analytics 55327, inspector 8283) + `site_url`/`additional_redirect_urls` → `http://127.0.0.1:3100`. Verificado en vivo: stack novi arriba con 12 contenedores healthy mientras hidrohuertos-app siguió con sus 11 intactos.
- [x] 1.3 `.env.test.local.example` creado; `.env.test.local` confirmado gitignoreado (`git check-ignore` → `.gitignore:21`, cero ediciones al .gitignore para eso).
- [x] 1.4 RED `tests/helpers/test-env.test.ts` (12 casos iniciales): suite fallando por módulo inexistente; 184 tests preexistentes intactos.
- [x] 1.5 GREEN `tests/helpers/test-env.ts`: parser KEY=VALUE puro + `loadTestEnv()` (solo lee `.env.test.local`; GuardError por missing-file/incomplete-env) + `isLocalSupabaseUrl()` + `assertLocalNoviStack()` (host loopback → sonda REST `service_requests` → bucket `invitation-assets`). Fix durante GREEN: hostname IPv6 `[::1]` trae corchetes en Node.
- [x] 1.6 `playwright.config.ts` (D6): chromium único, prod-build webServer :3100, `reuseExistingServer`, retries 1, trace retain-on-failure, screenshot only-on-failure, video off, env proceso `{...process.env, ...testEnv, PORT:"3100"}`, baseURL = BASE_URL.
- [x] 1.7 `vitest.config.ts` raíz: `exclude:["tests/integration/**"]` — hermeticidad R2 verificada (`pnpm test` verde sin docker).
- [x] 1.8 `scripts/seed-admin.ts` (D4): RED-GREEN sobre `planAdminUpsert` pura (2 casos); lookup paginado por email, create con email_confirm, siempre update role=admin+password. Node strip-types nativo (sin tsx). Idempotencia probada EN VIVO: 1ª corrida "created", 2ª "promoted existing" mismo id.
- [x] 1.9 Smoke E2E `e2e/smoke.spec.ts`: anónimo ve landing (200 + `#landing-claim` "algo especial" + título /Invitaciones/). Verde contra prod-build :3100.
- [x] 1.10 Doc-fixes #1+#2+#5+#4: Testing reescrito (comandos, prerequisito stack, advertencia LOCAL-ONLY, lead 553xx, warning build manual, tabla CHAR-001/002, contrato testids editor-shell/toast-message), L122 `strict_tdd:true`, puntero stale reemplazado, checklist manual conservada; Getting Started con nota de stack local obligatorio; línea cruzada en `.env.example`; una línea en `features/invitations/README.md`.
- [x] 1.11 GATE PR1: `pnpm lint` ✅ · `pnpm tsc --noEmit` ✅ · `pnpm test` 200/200 ✅ (sin docker) · `pnpm test:e2e` 1/1 ✅ con stack arriba · guard probado en vivo en ambas direcciones (novi procede; apuntar el seed a :54321 hidrohuertos aborta antes de escribir; URL hosteada aborta sin enviar requests — cubierto por test) · `supabase stop` ejecutado (0 contenedores novi, hidrohuertos 11 intactos).

### Commits (work units, en orden)

| Hash | Mensaje |
|------|---------|
| f0413db | docs(sdd): add novi-test-safety-net change artifacts |
| ebea648 | chore(supabase): move local stack to dedicated 553xx ports |
| a943694 | feat(test): add local-only env template and project-identity write guard |
| 8ba394d | fix(test): type loaded test env without unsafe cast |
| df26179 | feat(e2e): add chromium prod-build harness with hermetic unit run |
| 7ff18df | feat(test): add idempotent admin seed with pure upsert plan |
| 7e74ebd | docs(readme): rewrite testing section for local safety net |
| 4805b70 | fix(e2e): survive cjs config transpile and ungranted local tables |

### Evidencia TDD (ciclos RED-GREEN-REFACTOR)

| Tarea | Archivo test | Capa | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|-------|--------------|------|------------|-----|-------|-------------|----------|
| 1.4/1.5 guard | `tests/helpers/test-env.test.ts` | Unit (fetch inyectado, 0 mocks de módulo) | N/A (nuevo) | ✅ import falló | ✅ 12→15 casos | ✅ proceed + 404 + 403/42501 + no-local + transport + parser/loader edges | ✅ extracción `probeServiceRequestsMarker` |
| 1.8 seed plan | `tests/helpers/seed-admin.test.ts` | Unit (función pura) | ✅ 196/196 | ✅ módulo inexistente | ✅ 2 casos | ✅ rama create vs rama update-only | ➖ ya minimal |

Totales: **17 tests nuevos escritos primero**, 200/200 pasando. Configs/plantillas/docs exentos según tasks.md STRICT TDD (nota de la fase), gates verdes.

### Desviaciones del design (justificadas)

1. **Sonda `service_requests` acepta 403/42501 como marcador presente** (D2 refinado): los CLIs actuales ya NO auto-grantan privilegios de tabla; en un stack local fresco service_role no tiene SELECT ni siquiera en novi. Sondeo en vivo: novi responde `403 {"code":"42501"}` (tabla existe, protegida) vs stack ajeno `404 {"code":"PGRST205"}` (no existe). El guard trata ok OR 42501 como identidad confirmada; cualquier otra cosa aborta. Endpoint y superficie idénticos al diseño; se evitó migración nueva (constraint). Test RED-GREEN dedicado + caso negativo 403/PGRST301.
2. **Guard async movido a `e2e/global-setup.ts`**: Playwright transpila la config a CJS y rechaza top-level await Y factory async ("must export a single object"). `loadTestEnv()` (síncrono) queda en la config; `assertLocalNoviStack()` corre una vez por sesión en globalSetup — semántica D2 equivalente.
3. **`PORT: "3100"` explícito en el env del webServer**: `next start` sin PORT intentaba :3000 (ocupado por otra app del entorno); D6 asumía el bind en 3100.
4. **GuardError sin parameter-properties y `defaultRootDir` vía `process.cwd()`**: requisitos del strip-types de Node y del transpile CJS de Playwright respectivamente.
5. **Tamaño del slice**: ~769 líneas nuevas de código/docs (+lockfile y artifacts openspec) vs forecast 220–320. Exceso dominado por tests del guard (237 líneas, triangulación completa) y README. Un solo work-unit coherente; PR2 hereda todo listo.
6. **tsconfig**: `allowImportingTsExtensions:true` (necesario para que el script Node importe el helper con extensión `.ts` bajo moduleResolution bundler; seguro con noEmit).
7. **`.gitignore`**: añadidas entradas estándar de Playwright (`playwright-report/`, `test-results/`) — infra del harness.

### Qué hereda PR2

- Helper/guard listos: `import { loadTestEnv } from "@/../tests/helpers/test-env"` o ruta relativa; guard ya validado contra stacks real y ajeno.
- Seed idempotente + credenciales en `.env.test.local` (`TEST_ADMIN_EMAIL=admin@novi.test`) → login real vía `/login` (task 2.2).
- Contrato testids documentado pero AÚN SIN implementar en producto (task 2.1: `editor-shell` + `toast-message`, únicos cambios de producto permitidos).
- Harness Chromium 1.62.1 con navegador `-1234` descargado además del `-1223` cacheado.
- Slugs únicos por run: convención `E2E-{runId}-{caso}` (D9) disponible; smoke spec como plantilla mínima.
- Pendiente conocido para PR2/PR3: grants de tablas en stack local fresco son inexistentes (auto-grant off) — las suites de integración de PR3 que lean filas con service_key chocarán con lo mismo que motivó la desviación #1; usar cliente admin/authenticated real o documentarlo.

### Estado

11/11 tareas Phase 1 completas. Gates PR1 todos verdes. Sin push ni PR (esperando decisión del orquestador). Phase 2 (PR2) lista para arrancar sobre esta branch.
