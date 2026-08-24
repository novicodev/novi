# Documentation Review Report: novi-test-safety-net

**Date**: 2026-08-24
**Reviewer**: sdd-doc-review (automated)
**Mode**: Review-only launch — NO documentation files were modified in this phase. All updates below are verdicts + approved fixes to fold into `tasks.md`, per orchestrator instruction.

## 0. Inputs Parsed

From `proposal.md ## Documentation Impact`:
- `[x]` Architecture Docs — "No changes required" → sanity-checked, confirmed correct (§1.3).
- `[ ]` ADR — "Not required" → verdict requested, confirmed correct (§2).
- `[x]` Feature Documentation — "No changes required" → sanity-checked, confirmed with one optional pointer (§1.2).
- `[x]` Other Documentation — Update `README.md`: comandos e2e/integración/seed + advertencia env local-only → CONFIRMED and expanded (§1.1).

Inventory reviewed: root `README.md`, `features/invitations/README.md`, `docs/adr/0001…0004`, all seven `openspec/specs/*` capabilities, `openspec/config.yaml`, `.env.example`, `package.json`, `supabase/migrations/*` (8 confirmadas), `supabase/config.toml` (via exploration), y `exploration.md` del change. Targeted greps: `playwright|E2E|integraci|vitest|testing|data-testid` sobre specs.

## 1. Per-Document Impact Verdicts

| # | Document | Verdict |
|---|----------|---------|
| 1 | `README.md` | **update-in-this-change** (confirmado; ~4 spots en Testing + Getting Started) |
| 2 | `features/invitations/README.md` | **unchanged** por este change; puntero opcional en Testing Notes; staleness pre-existente sigue diferido |
| 3 | `docs/adr/0001–0004` | **unchanged** (sin acción) |
| 4 | `openspec/specs/*` (siete) | **unchanged behaviorally** — Modified Capabilities: None CONFIRMADO; dos watch-items sin requerir deltas (§3) |
| 5 | `openspec/config.yaml` | **update-at-archive** — OMITIDO en la propuesta; queda stale al aterrizar el change (§1.5) |
| 6 | `.env.example` | **unchanged**; las plantillas nuevas `.env.*.example` son archivos aparte (naming por decidir, §4) |

### 1.1 Root `README.md` — update-in-this-change (CONFIRMADO)

La sección `## Testing` (L115–124) es exactamente la que el change edita; tres fixes en una sola pasada:

1. **Comandos nuevos**: agregar `pnpm test:e2e`, `pnpm test:integration`, seed admin (`scripts/seed-admin.ts`) + prerequisito `supabase start` local para integración, con advertencia explícita de env local-only (`127.0.0.1`/`localhost`; jamás `.env.local`, que apunta al proyecto hosteado con service keys). *Owner: PR1 slice.*
2. **Puntero stale L123**: hoy remite a `openspec/changes/novi-mvp-invitaciones/specs` (archivado) como recomendación de playwright — reemplazarlo por los comandos reales que este change introduce. *Owner: mismo edit.*
3. **Drift pre-existente L122**: `strict_tdd: false` contradice `config.yaml` (`strict_tdd: true`). Ya fue flaggeado en doc-review #8 (deferred); como el edit toca esta misma sección, corregirlo oportunísticamente aquí. *Owner: mismo edit.*
4. **Getting Started (L126–155)**: Prerequisites dice "Supabase project (local via CLI or hosted)" — la suite de integración hace OBLIGATORIO el stack CLI local; documentarlo más el conflicto de puertos (§5, hecho de entorno nuevo). *Owner: PR1 o PR3.*

### 1.2 `features/invitations/README.md` — unchanged / puntero opcional

Este change no altera ningún comportamiento del ciclo de vida (create→edit→publish→view), así que "Feature Docs: no changes required" es **correcto**. Opcional (no bloqueante): su sección `Testing Notes` (L127–131) podría ganar una línea apuntando a las suites e2e/integración que ahora ejercen esos flujos. El staleness PRE-existente persistente (Status L5 "scaffolding pending", tabla de capabilities 4 de 7) NO es culpa de este change → sigue deferido al pase de higiene docs ya identificado.

### 1.3 `docs/adr/0001–0004` — unchanged

Registros point-in-time; este change no toca decisiones que ellos gobiernen (jsonb dual, registry/theming, tokens landing, intake boundary).

### 1.4 Siete specs — Modified Capabilities: None VERIFICADO

Los testids son atributos DOM inertes; ninguna sentencia declaratoria de las siete capabilities deviene falsa por existir suites de test. Dos watch-items (ninguno requiere delta):

- `public-invitation` **L107** — escenario "Slug collision prevented **in e2e**": existe en spec DESDE ANTES de haber capa e2e. Este change entrega esa capa y es su hogar natural: design debe decidir satisfacerlo (caso E2E de colisión → `valentina-xv-2` o `SLUG_TAKEN`) o declarar deferral explícita en tasks. Silencio = hueco.
- `public-landing` **L205** — la contract suite vitest (`source-contracts.test.ts`) MUST fallar `pnpm test` ante deriva: exige que el run por defecto siga siendo hermético. Esto RESUELVE la pregunta abierta del layout de integración (ver §4.2): `tests/integration/**` NO puede entrar al `include` por defecto.

### 1.5 `openspec/config.yaml` — HALLAZGO: omitido en Documentation Impact

Al aterrizar el change, cuatro zonas de config.yaml quedan factualmente falsas:

- **context L8**: "sin capa de integración (@testing-library/react/msw) ni E2E (playwright) aún".
- **reason_strict_tdd L13**: lista integración/E2E entre "Capas NO disponibles… hasta que esas capas se instalen".
- **testing.layers.integration.available: false** y **testing.layers.e2e.available: false** → pasan a `true` con sus tools reales (nota: msw/@testing-library siguen NO instalados — la integración es vitest+supabase-js contra stack local; describir eso, no copiar el placeholder).

Es documentación viva de capacidades (mismo estatus que los specs): **update obligatorio en archive-sync**, no en los PRs de código. *Owner: sdd-archive.*

### 1.6 `.env.example` — unchanged, con nota

Las plantillas de test son archivos NUEVOS (`.env.*.example`, gitignoreado el real). `.env.example` no cambia; opcionalmente una línea cruzada "para tests ver .env.<suite>.example". El naming exacto es gap de design (§4.1).

## 2. Cumplimiento de Convenciones (config.yaml)

| Regla | Estado |
|---|---|
| Rollback plan (obligatorio si RLS/migraciones) | ✅ Presente y bien acotado: aditivo, sin migraciones, `supabase stop` descarta el stack; revert PR3→PR1 |
| Justificación técnica de dependencias fuera de stack | ✅ `@playwright/test` justificado con alternativas rechazadas (msw/RTL, Cypress); `--env-file` nativo evita dotenv. Playwright no está en `allowed` ni en `forbidden_without_justification` → aplica la nota general ("razón técnica clara y aprobada en proposal/design"): design DEBE re-declarar la aprobación |
| Given/When/Then + RFC 2119 | N/A en proposal (no hay deltas declarados); aplica a specs si caracterizan hallazgos como requisitos |
| Presupuesto 400 líneas | ⚠️ Forecast total excede budget (~750–1120); por-PR ≤400 declarado; "Decision needed before apply: Yes" honra ask-always ✅ |
| strict_tdd: true / apply.tdd | La lógica testeable nueva (guard localhost, seed idempotente) debería nacer RED-GREEN; el Success Criteria #3 ya exige guard testeado ✅ |
| Out-of-scope respetado | ✅ No tocar `novi-private-first-request-funnel/`; coverage/msw/CI diferidos explícitamente |

## 3. Nuevo Hecho de Entorno — Input de Design (post-propuesta)

El stack Supabase local de OTRO proyecto (**hidrohuertos-app**) está RUNNING y ocupa los puertos por defecto 54321+. Consecuencias:

1. `novi supabase start` chocará si ambos conviven → design debe elegir estrategia: puertos propios en `supabase/config.toml` (recomendado: elimina la clase de problema) o stop-order documentado (frágil, depende de disciplina humana).
2. **Nuance crítico para el guard**: un stack equivocado de OTRO proyecto TAMBIÉN vive en `127.0.0.1`/`localhost` → el guard propuesto (chequear hostname) NO detecta el mix-up cross-project. Debe verificar identidad de proyecto (p. ej., presencia de una tabla/marcador de migraciones de novi antes de cualquier write), además del host.
3. Disco liberado a ~8 GB disponibles: costo ~400 MB de navegadores holgado. Chromium de Playwright YA cacheado localmente → menor fricción de primer arranque que lo forecasteado; actualizar estimación de costo en tasks si aplica.

## 4. Gaps/Ambigüedades que spec+design deben resolver

1. **Naming de env/plantillas**: exploración sugiere `.env.e2e` + `.env.integration.example` — ¿uno o dos archivos? ¿vars (`SUPABASE_URL` vs `NEXT_PUBLIC_*`)? Fijar nombres únicos y documentarlos en README.
2. **Layout de integración**: propuesta deja abierto "include ajustado o comando aparte". La constraint de `public-landing` L205 (run default hermético) + "docker NO requerido en `pnpm test`" FUERZAN comando/proyecto separado. Cerrar la decisión en design.
3. **Forma del seed admin**: mecanismo de idempotencia (¿lookup por email + promote `app_metadata.role='admin'` vía service key local?), fuente de credenciales (¿vars de env de test?), y cómo inicia sesión el E2E (`/login` tras seed, según exploración).
4. **Contrato de testids**: cuáles ≤3, dónde se declaran/documentan (archivo de contrato), convención de nombres. Decidir también si `CreateEventButton` necesita alguno o solo `EditorClientWrapper`.
5. **Ubicación y etiquetado de characterization tests**: los dos hallazgos PINNED (`updateDraftConfig` filas-afectadas; shell del editor expone `draft_config`) necesitan etiqueta/marca encontrable (comentario canónico, tag, o tabla en README) para que el change futuro de fixes los ubique y dé vuelta sin arqueología.
6. **Estrategia de puertos** (§3): config.toml propio vs stop-order; reflejarla en README Getting Started.
7. **Escenario slug-collision** (§1.4): satisfacer en E2E o deferir explícito.
8. **Aislamiento de datos E2E**: re-runs chocarán con UNIQUE de slug → slugs únicos por run o teardown; definir política de limpieza (el rollback menciona `supabase stop`, pero no limpieza intra-sesión).

## 5. Contradicciones verificadas (no-contradicciones confirmadas)

1. "Reusa las 8 migraciones existentes" ✅ HOY (8 archivos en `supabase/migrations/`). Riesgo de secuencia: si `novi-private-first-request-funnel` aterriza primero, el conteo cambia — la suite debe anclar behavior a policies/tablas POR NOMBRE, no por cantidad. Sin conflicto actual.
2. "Producto intocado salvo ≤3 testids opcionales" vs claim "no cambia comportamiento" — consistente (atributos inertes); aceptar la excepción declarada.
3. Scripts nuevos (`test:e2e`, `test:integration`) no colisionan con `package.json` actual (solo `test`/`test:watch`).
4. "No se requieren delta specs" ✅ verificado contra las siete capabilities (§1.4); contraste con precedent landing-editorial (donde SÍ hubo prose-delta): allí una sentencia declaratoria quedó falsa; aquí ninguna lo hace.

## 6. Approved Doc Fixes (fold into tasks.md)

1. **`README.md` ~L115–124** (Testing) — comandos e2e/integración/seed + advertencia env local-only; reemplazar puntero stale L123 (change archivado); corregir L122 `strict_tdd: false`→`true` en el mismo edit. *Owner: PR1.*
2. **`README.md` ~L126–155** (Getting Started/Prerequisites) — stack CLI local requerido para integración; nota de puertos/conflicto según decisión de design. *Owner: PR1 o PR3.*
3. **`openspec/config.yaml`** — context L8, reason_strict_tdd L13, `testing.layers.{e2e,integration}` → available true con descripción real (playwright e2e; vitest+supabase-js local para integración; msw sigue ausente). *Owner: sdd-archive (sync), nunca en PRs de código.*
4. *(Opcional)* **`features/invitations/README.md`** Testing Notes — una línea apuntando a suites e2e/integración. *Owner: cualquier PR con presupuesto.*
5. *(Opcional)* **`.env.example`** — línea cruzada hacia la plantilla de test. *Owner: PR1.*

## Summary

- Architecture docs changed (this phase): **0** (verificado "no changes required" — correcto)
- ADRs created: **0** (veredicto "Not required" CONFIRMADO; rationale completo vive en Dependencies/design)
- Feature docs changed: **0** (confirmado; puntero opcional item 4)
- Other docs changed: **0** (review-only; README update CONFIRMADO y expandido — items 1–2; config.yaml agregado al alcance de archive-sync — item 3)

**Top risks**: (1) config.yaml stale post-change si archive-sync no lo incluye; (2) guard hostname-only ciego al mix-up cross-project localhost; (3) layout de integración mal elegido rompe hermeticidad exigida por `public-landing` L205; (4) conteo de migraciones acoplado al change private-first en vuelo.
