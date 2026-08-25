# Design: novi-test-safety-net

> Nota de supersesión: la propuesta declaraba "Capabilities: None"; la fase de specs creó la capability `test-safety-net` (requisitos de infraestructura de test). Este diseño satisface ese spec; sigue sin haber deltas de capabilities de producto.

## Technical Approach

Red de tres capas sobre el código actual sin tocar producto (salvo 2 `data-testid` inertes, D7): (1) E2E Playwright contra build de producción ejercita crear→editar→guardar→publicar→modificar draft→`/{slug}` intacto; (2) proyecto vitest separado (`pnpm test:integration`) con cliente `supabase-js` REAL contra `supabase start` local aserta RLS/Storage/filas-afectadas **por nombre** de policy/tabla; (3) seed admin idempotente en Node. Un solo env de test `.env.test.local` cargado explícitamente por ambos runners vía helper propio; guard doble (host localhost **Y** identidad novi) aborta antes de todo write.

## Architecture Decisions

### D1 · Estrategia de puertos

| Opción | Tradeoff | Decisión |
|---|---|---|
| **Puertos propios en `supabase/config.toml`** | Un edit una vez; elimina la CLASE de conflicto (incl. shadow/analytics/inspector); corre paralelo a hidrohuertos-app sin coordinación | **Elegida** |
| Stop-order documentado de hidrohuertos-app | Cero diff de config; frágil (disciplina humana), rompe CI futuro, error silencioso si alguien olvida | Rechazada |

Puertos: `543xx → 553xx` — `[api]` 55321, `[db]` 55322, shadow 55320, `[studio]` 55323, `[local_smtp]` 55324, `[analytics]` 55327, `[edge_runtime].inspector_port` 8283. La app bajo E2E corre en **:3100** (el dev :3000 del desarrollador queda intocable); `auth.site_url`/`additional_redirect_urls` pasan a `http://127.0.0.1:3100`. Sin CI hoy; en contenedor los puertos fijos siguen siendo válidos.

### D2 · Guard de escritura: host + identidad de proyecto

Sin migración nueva (constraint): el marcador canónico son superficies EXCLUSIVAS de novi sondadas por nombre vía REST con service key local: tabla **`service_requests`** (migración `20260823000001`) y bucket **`invitation-assets`**. Alternativas rechazadas: hostname solo (ciego al mix-up cross-project en 127.0.0.1 — hallazgo doc-review §3.2); tabla-marcador nueva (viola "sin migraciones"); claves well-known (idénticas en TODO stack local → no identifican); `schema_migrations` (existe en cualquier proyecto Supabase).

```text
Runner(seed|integration|playwright.config)
   │ 1. carga .env.test.local (helper propio; NUNCA .env.local)
   │ 2. assert host ∈ {127.0.0.1, localhost, ::1}      ──NO──▶ ABORT
   │ 3. GET /rest/v1/service_requests?select=id&limit=1
   │    GET /storage/v1/bucket (lista contiene invitation-assets)
   │       ¿ambos presentes?
   │            └─NO──▶ ABORT "stack ajeno en localhost"
   ▼ 4. continuar (writes permitidos)
```

Contrato: `assertLocalNoviStack(env): Promise<void>` en `tests/helpers/test-env.ts`; lanza `GuardError` citando qué check falló. Unit-testeado RED-GREEN (Success Criteria #3).

### D3 · Env: nombres, archivo único y carga

| Opción | Tradeoff | Decisión |
|---|---|---|
| **Un archivo `.env.test.local`** (ya gitignoreado por `.gitignore` existente — cero ediciones) + plantilla comprometida `.env.test.local.example` | Ambas suites apuntan al MISMO stack → un archivo evita drift; ignora regla pre-existente | **Elegida** |
| Dos archivos (.env.e2e / .env.integration) | Separación nominal; duplicación de vars idénticas | Rechazada |
| `node --env-file` / dotenv | El primero no cubre el shell del webServer ni vite uniformemente; el segundo es una dep innecesaria (proposal ya lo anticipó) | Rechazados |

Carga: helper `tests/helpers/test-env.ts` (parser fs ≈15 líneas) usado por `playwright.config.ts` y `tests/integration/vitest.config.ts`; aborta si falta el archivo o el host no es local. **Punto clave**: `next build` inlinea `NEXT_PUBLIC_*` leyendo `.env.local` (¡hosteado!). El webServer inyecta `env: { ...process.env, ...testEnv }` (la precedencia proceso > archivos gana en build Y start) para hornear localhost determinísticamente. Los helpers de test jamás leen `.env.local`.

Variables: `SUPABASE_URL=http://127.0.0.1:55321`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (well-known locales de `supabase status`), `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD`, `BASE_URL=http://127.0.0.1:3100`.

### D4 · Seed admin idempotente

`scripts/seed-admin.ts`, corrido como `node scripts/seed-admin.ts` (Node ≥26 strip-types nativo; sin tsx/ts-node). Cliente service_role → lookup por email (`auth.admin.listUsers`) → si no existe `createUser({email_confirm:true, password})`; siempre `updateUser({app_metadata:{role:"admin"}, password})`. Idempotente por lookup+upsert: re-ejecución termina OK sin duplicados. Sin avatar sembrado (rechazado: Storage se ejercita en integración con buffers generados en memoria — menos estado que mantener). Login E2E real vía `/login` tras el seed; inyección de cookies sb-* descartada (frágil ante cambios de formato).

### D5 · Layout de la suite de integración

Comando separado: `"test:integration": "vitest run --config tests/integration/vitest.config.ts"` con `include: ["tests/integration/**/*.test.ts"]`. **Obligatorio** añadir al `vitest.config.ts` raíz `exclude: ["tests/integration/**"]`: su include actual `tests/**/*.test.ts` los capturaría y rompería la hermeticidad de `pnpm test` exigida por public-landing L205. La suite asume `supabase start` ya levantado (prerrequisito README); NO bootea docker ella misma (lento/frágil) — si el stack no responde, el guard falla rápido con mensaje accionable. Archivos: `rls-matrix`, `storage-policies`, `draft-config-rows`, `publish-atomicity`, `characterization` — todos anclan a nombres de policy/tabla (`events public can read published only`, `events authenticated admin all`, `invitation-assets authenticated admin {insert,update,delete}`), nunca a conteos.

### D6 · Layout Playwright

`playwright.config.ts` en raíz; `testDir: "e2e/"`; **proyecto único `chromium`** (caché local `chromium-1223`; Firefox/WebKit fuera). webServer: `command: "pnpm build && pnpm start"`, `port: 3100`, `env` inyectado (D3), `reuseExistingServer: true`. Prod-build elegido sobre `next dev` (exploración §D: compilación on-demand = flakiness); costo 30–60 s amortizado por caché. `retries: 1` siempre; `trace: "retain-on-failure"`; `screenshot: "only-on-failure"`; video off; `baseURL = BASE_URL`.

### D7 · Contrato de selectores y testids (≤3)

Política: rol/texto-visible primero (los textos ES del producto cambian menos que la estructura que el refactor va a reescribir). Contrato: exactamente **2** — `editor-shell` (raíz de `EditorClientWrapper`; esperas de montaje async sin acoplarse a copy interno) y `toast-message` (contenedor del toast autodestructivo de 2–4 s; se aserta texto dentro sin carrera). `CreateEventButton`: **cero** (role=button + nombre accesible alcanza). El contrato vive en la sección Testing del README (archivo-aparte rechazado: tercer lugar que puede driftar). Convención kebab-case plano.

### D8 · Etiquetas characterization

Bloque cabecera buscable por `grep @characterization`:

```ts
/**
 * @characterization CHAR-001 — updateDraftConfig retorna success con id inexistente (no verifica filas).
 * Fix futuro: al corregirlo, este test DEBE revertirse conscientemente.
 * Ver requirement "Characterization Tests Pin Known Findings" en openspec/specs/test-safety-net/spec.md.
 */
```

IDs: **CHAR-001** (filas-afectadas) y **CHAR-002** (anónimo recibe `draft_config` del shell publicado). Tabla espejo ID→descripción en README Testing.

### D9 · Aislamiento y cleanup E2E

Slugs únicos por corrida: títulos `E2E-{runId}-{caso}` con `runId = Date.now().toString(36)` → el slug derivado jamás colisiona con el UNIQUE; re-corridas independientes (escenario "Suite green twice"). Sin teardown destructivo entre runs (rechazado: deletes con service key = carreras y riesgo si el guard falla); los residuos viven en un stack desechable; `supabase db reset` limpia a demanda. GC de storage: out-of-scope (propuesta).

### D10 · Colisión de slug (public-invitation L107)

**SATISFECHO** en E2E (PR2): dos creaciones con mismo título → la segunda resulta en URL pública distinta (sufijo) O mensaje `SLUG_TAKEN` visible; el caso aserta cualquiera de los dos comportamientos especificados. Fallback honesto: si ninguna vía es observable en UI, tasks registra la deferral explícita (el spec exige "deferencia MUST constar en tasks").

## Data Flow

```text
.env.test.local ──▶ test-env.ts ──▶ guard(D2) ──┬─▶ seed-admin.ts ──▶ Auth local (admin)
                                                ├─▶ tests/integration ──▶ RLS/Storage/Postgres (:55321/:55322)
                                                └─▶ playwright.config(webServer env) ──▶ next build+start :3100 ──▶ Chromium
                                                                                        └─▶ mismo stack local (D1/D3)
```

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `supabase/config.toml` | Modify | puertos 553xx (D1) + site_url :3100 |
| `package.json` / `pnpm-lock.yaml` | Modify | +`@playwright/test` (devDep, justificada en proposal); scripts `test:e2e`, `test:integration`, `seed:admin` |
| `playwright.config.ts` | Create | D6 |
| `vitest.config.ts` | Modify | `exclude: ["tests/integration/**"]` (hermeticidad) |
| `tests/integration/vitest.config.ts` + 5 suites | Create | D5 |
| `tests/helpers/test-env.ts` | Create | parser env + guard `assertLocalNoviStack` |
| `scripts/seed-admin.ts` | Create | D4 |
| `.env.test.local.example` | Create | plantilla D3 (real ya ignorada) |
| `e2e/*.spec.ts` | Create | flujo crítico + aislamiento + 404 + smoke template + colisión slug |
| `(admin)/.../EditorClientWrapper.tsx` + contenedor toast | Modify | 2 `data-testid` (D7), nada más |
| `README.md` | Modify | comandos, prerequisito `supabase start`, advertencia local-only, contrato testids, tabla CHAR (doc-review items 1–2, 4) |

## Testing Strategy

| Layer | What | How |
|-------|------|-----|
| Unit | guard (host/identidad/abort), pureza del upsert de seed | vitest RED-GREEN (strict_tdd), mocks del patrón casa |
| Integration | matriz RLS por nombre, Storage, filas de `updateDraftConfig`, atomicidad publish, CHAR-001/002 | `pnpm test:integration` contra stack local (D5) |
| E2E | flujo crítico, aislamiento draft/publicado, 404, gating Publicar, smoke template, colisión slug | `pnpm test:e2e` Chromium prod-build (D6) |

## Migration / Rollout

No migraciones ni cambios de esquema/RLS. Todo aditivo: revertir PR3→PR1 restaura el estado exacto; `config.toml` vuelve a 543xx con checkout; el stack local se descarta con `supabase stop`. Ningún dato remoto interviene (guard D2).

## Open Questions

- None blocking. Tasks confirma el split final 3-PR (ask-always) y, si aplica, la deferral explícita del caso D10.
