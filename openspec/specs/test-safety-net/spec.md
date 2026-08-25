# test-safety-net Specification

## Purpose

Red de seguridad previa al refactor del editor: E2E Playwright del flujo crítico publicado + integración real contra Supabase local (RLS, Storage, filas afectadas). Infraestructura pura: aserta comportamiento ya especificado (public-invitation, event-management, public-landing) sin añadir requisitos.

## Requirements

### Requirement: Environment Isolation and Project-Identity Write Guard

E2E e integración MUST usar env propio apuntando SOLO al stack local y MUST NOT leer `.env.local`. Antes de toda operación destructiva el guard MUST verificar host localhost/127.0.0.1 Y identidad novi (marcador canónico en la DB); cualquier fallo MUST abortar antes de escribir. Puertos: design; requisito = cero interferencia cross-project.

#### Scenario: Correct stack proceeds

- GIVEN env de tests 127.0.0.1 con marcador novi
- WHEN corre el guard
- THEN permite operar

#### Scenario: Foreign project aborted

- GIVEN stack ajeno local en 127.0.0.1 sin marcador novi
- WHEN corre el guard
- THEN aborta todo write citando identidad

#### Scenario: Non-local URL aborted

- GIVEN SUPABASE_URL fuera de localhost
- WHEN corre el guard
- THEN aborta; `.env.local` nunca cargada

### Requirement: Separate Command Preserves Hermetic Default

La integración MUST correr por comando separado (`pnpm test:integration`) y MUST NOT entrar al include por defecto de vitest; `pnpm test` MUST seguir verde sin docker ni stack local (public-landing L205).

#### Scenario: Unit run stays hermetic

- GIVEN máquina sin docker ni stack levantado
- WHEN corre `pnpm test`
- THEN suites unitarias pasan sin conexión

#### Scenario: Integration runs explicitly

- GIVEN stack local levantado con seed
- WHEN corre `pnpm test:integration`
- THEN RLS, Storage y publish asertan contra DB real

### Requirement: Real-Database Assertion Matrix

La suite MUST asertar políticas/tablas POR NOMBRE (nunca conteo). RLS `events`: anon lee published ✅, draft ❌, muta ❌; authenticated-sin-rol ❌; admin CRUD ✅. Storage `invitation-assets`: anon upload ❌, admin ✅. Más: filas afectadas reales de `updateDraftConfig`; publish atómico (`published_config` == `draft_config`).

#### Scenario: Matrix enforced by policy name

- GIVEN anon, authenticated-sin-rol y admin
- WHEN intentan lecturas, mutaciones y uploads
- THEN solo admin completa CRUD/upload; anon ve solo published; draft inaccesible

#### Scenario: Draft save verifies affected rows

- GIVEN draft_config válido para id existente
- WHEN `updateDraftConfig` persiste
- THEN verifica ≥1 fila realmente afectada

### Requirement: Characterization Tests Pin Known Findings

Los hallazgos conocidos MUST fijarse como characterization tests etiquetados hacia sus changes futuros de fix: (a) `updateDraftConfig` retorna success con id inexistente (sigue pinneado). El hallazgo (b) — anónimo recibía `draft_config` del shell del editor publicado (CHAR-002) — está **resuelto** por `fix-char002-draft-leak` (2026-08-24, PR #29): sus aserciones fueron invertidas a no-fuga (DB 42501 + payload RSC sin `draftMarker`) y hoy corren como regresión "CHAR-002 fixed regression", no como pin. Fixes pendientes fuera de alcance; si uno aterriza, su test falla y MUST actualizarse conscientemente.

#### Scenario: Current behavior pinned

- GIVEN código actual sin fixes
- WHEN corren los characterization tests
- THEN el hallazgo vigente (a) pasa documentando comportamiento bajo etiqueta; la regresión invertida (b) pasa afirmando no-fuga (CHAR-002 fixed regression)

#### Scenario: Future fix forces conscious update

- GIVEN change futuro corrige un hallazgo
- WHEN corre la suite
- THEN ese test falla señalando etiqueta y change absorbente

### Requirement: E2E Critical Flow With Re-Run Isolation

Playwright MUST ejercitar en build producción: crear→editar→guardar→publicar→modificar draft→`/{slug}` intacto mostrando lo publicado ANTERIOR; gating de Publicar; 404 anónimo de slug no publicado. Re-corridos MUST tolerar estado remanente (slugs únicos por run o limpieza). SHOULD cubrir colisión de slug (`valentina-xv-2`/`SLUG_TAKEN`, escenario pre-existente de public-invitation); deferencia MUST constar en tasks.

#### Scenario: Suite green twice

- GIVEN corrida completa verde con sus datos
- WHEN re-corre la suite
- THEN pasa sin choques UNIQUE ni residuos

#### Scenario: Published isolation and 404

- GIVEN publicado con draft modificado después y slug nunca publicado
- WHEN anónimo visita `/{slug}` publicado y luego el draft
- THEN ve lo publicado anterior (no borrador) y el draft da 404

### Requirement: Idempotent Admin Seed

El seed (`scripts/seed-admin.ts`) MUST ser idempotente: re-ejecuciones no duplican ni fallan, promoviendo admin vía API local con credenciales del env de tests.

#### Scenario: Seed rerun safe

- GIVEN seed ya aplicado
- WHEN re-ejecuta el script
- THEN termina OK sin duplicados conservando admin
