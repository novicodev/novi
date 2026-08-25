# Proposal: novi-test-safety-net — Red de seguridad previa al refactor del editor

## Intent

El editor se refactorizará próximamente (monolito de 677 líneas) sin red: hoy solo hay 184 unit tests con mocks totales — cero DOM vivo, cero DB real, nada aserta RLS, Storage ni el flujo publicado. Este change construye ANTES del refactor: E2E del flujo crítico (crear → editar → guardar → publicar → modificar draft → verificar `/{slug}` público intacto) + integración real contra Supabase local. Es infraestructura de test pura: no cambia ningún comportamiento de producto.

## Scope

### In Scope
1. **Playwright**: `playwright.config.ts` (raíz; webServer `next build && next start` + `reuseExistingServer`) y `e2e/**` con el flujo crítico completo, aislamiento draft/público tras publicar, gating del botón Publicar, 404 anónimo para slug no publicado, un smoke por template.
2. **Integración contra `supabase start` local** (127.0.0.1:54321, reusa las 8 migraciones existentes): matriz RLS de `events` (anon lee published ✅ / draft ❌ / muta ❌; authenticated sin rol ❌; admin CRUD ✅), policies de Storage `invitation-assets` (anon upload ❌, admin ✅), verificación de filas afectadas de `updateDraftConfig`, atomicidad de publish. Comando separado `pnpm test:integration` (docker NO requerido en `pnpm test`).
3. **Seed admin idempotente** (`scripts/seed-admin.ts`, Node + API admin local).
4. **Seguridad de entorno (requisito duro, riesgo ALTO)**: env propio de tests apuntando SOLO a localhost; guard que ABORTA antes de cualquier operación destructiva si la URL Supabase no es 127.0.0.1/localhost. Prohibido leer `.env.local` (apunta al proyecto hosteado con service keys).
5. README breve: cómo correr e2e/integración/seed.

### Out of Scope
- **Arreglar los dos hallazgos caracterizados** — se PINNED como characterization tests que documentan comportamiento actual; los fixes son changes futuros separados: (a) `updateDraftConfig` retorna success con id inexistente (no verifica filas); (b) un anónimo puede abrir el shell del editor de un evento publicado y recibir `draft_config` (RLS row-level, sin control de columnas).
- @testing-library/react + msw → diferidos al change del refactor del editor (los contratos de componentes se moverán ahí). Coverage tooling (@vitest/coverage-v8). CI/workflows. Visual regression. GC de storage. Drift README (`supabase:gen-types`). No tocar `openspec/changes/novi-private-first-request-funnel/`.

## Capabilities

> Investigado `openspec/specs/`: event-management, invitation-editor, invitation-template, public-invitation, public-landing, shared-primitives, template-editorial-calida.

### New Capabilities
None. Infraestructura de test: ningún requisito nuevo de producto; las suites nuevas asertan requisitos YA existentes (RLS, publishableSchema, aislamiento público).

### Modified Capabilities
None. No cambia ningún requisito de ninguna capability → **no se requieren delta specs** (convención openspec: cambios sin comportamiento de producto no producen specs).

## Approach

Exploración Approach 1 (híbrido): Playwright cubre navegador/flujo; Vitest node + cliente supabase-js REAL contra stack local cubre límites RLS/Storage (única forma de asertar políticas reales). Unit layer existente no se duplica. Selectores por rol/texto visible + máximo 2–3 `data-testid` declarados como contrato de test (resiliencia al refactor venidero). Seed admin vía script Node.

**Forecast vs presupuesto (400 líneas)**: PR1 infra+seed+smoke (~220–320) → PR2 E2E flujo crítico (~250–380) → PR3 suite RLS/Storage (~280–420); lockfile aparte. Total excede el budget → **Decision needed before apply: Yes** (ask-always). Cadena stacked-to-main recomendada: **Sí**. Secuencia deliberada: esta red precede y habilita el refactor del editor.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `package.json` / `pnpm-lock.yaml` | Modified | +`@playwright/test` (devDep); scripts `test:e2e`, `test:integration` |
| `playwright.config.ts`, `e2e/**` | New | harness + specs del flujo crítico |
| `tests/integration/**` | New | suite RLS/Storage/filas-afectadas (include ajustado o comando aparte) |
| `scripts/seed-admin.ts`, `.env.*.example` | New | seed idempotente + plantilla env (real gitignored) |
| `EditorClientWrapper.tsx` / `CreateEventButton.tsx` | Modified (opcional, mínimo) | ≤3 `data-testid` solo si design lo exige |

Producto intocado salvo esos testids opcionales. Sin migraciones ni cambios de esquema/RLS.

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Un test escribe contra el Supabase hosteado (env mixto) | High si se ignora | env propio + guard localhost-only obligatorio antes de todo write (In Scope #4) |
| Flakiness E2E (`next dev` on-demand, toasts autodestructivos 2–4 s) | Med | servidor prod-build, esperas por texto/rol estables, retries 1–2 |
| Selectores rotos durante el refactor próximo | Med | roles/textos visibles + contrato mínimo de testids; churn aceptado y acotado |
| Costo de arranque (~400 MB navegadores + imágenes docker, una vez) | Low-Med | documentado en README; arranques posteriores rápidos |

## Rollback Plan

Todo aditivo: revertir cada PR en orden inverso (PR3→PR1) restaura el estado exacto. Sin migraciones RLS/esquema que revertir; el stack local se descarta con `supabase stop`. Los testids opcionales se revierten junto a su PR. Ningún dato de producción interviene (guard localhost).

## Documentation Impact

### Architecture Docs
- [x] No changes required.

### ADR
- [ ] Not required — la elección de herramientas queda justificada en Dependencies/design; no introduce categoría arquitectónica duradera.

### Feature Documentation
- [x] No changes required.

### Other Documentation
- [x] Update: `README.md` — comandos e2e/integración/seed + advertencia de env local-only.

## Dependencies

1. **`@playwright/test`** (devDep) — justificación técnica: única vía para ejercitar el flujo real de navegador (crear→publicar→aislamiento draft/público) contra el build de producción, que es el objetivo declarado. Costo: ~400 MB de navegadores, descarga única local. Alternativas rechazadas: msw/@testing-library interceptan fetch/componentes pero no cubren navegador real ni RLS/Storage; Cypress: más pesado, otro runner/ecosistema.
2. **Sin librería de env nueva** — Node ≥20 provee `--env-file` nativo y vitest permite inyectar env en config; dotenv/dotenvx innecesarios. Se reintroducirá solo si design encuentra un hueco concreto.

## Success Criteria

- [ ] E2E verde contra build prod: crear→editar→guardar→publicar→modificar draft→`/{slug}` sigue mostrando el contenido publicado anterior; slug no publicado → 404 anónimo
- [ ] Matriz RLS + Storage verde contra stack local; ambos hallazgos fijados como characterization tests documentados (sin corregirlos)
- [ ] Guard localhost-only presente y testeado (aborta si URL ≠ localhost)
- [ ] `pnpm test` sigue verde sin docker; `test:e2e`/`test:integration` funcionan según README
- [ ] Cada PR de la cadena ≤400 líneas cambiadas
