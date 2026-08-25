# Delta for event-management

## ADDED Requirements

### Requirement: Draft config sin rol admin (no-fuga)

The system MUST NOT exponer `draft_config` a ningún actor sin rol admin, en ninguna capa. La protección se compone de tres capas: proyección a nivel app (la superficie pública MUST seguir leyendo solo `published_config` — requisito existente, se conserva), privilege de columna a nivel DB (anon MUST NOT leer `draft_config` por SELECT directo) y gate de la ruta del editor (la página del editor MUST evaluar la autorización ANTES de ejecutar el fetch de datos y responder `notFound()` a actores sin rol admin). Supuesto registrado: `authenticated`-sin-rol queda protegido por RLS de filas (0 filas), NO por privilege de columna — si una policy futura otorga select a `authenticated`, este requisito MUST revisarse. Quedan explícitamente fuera de este delta: la migración de grants generales (`auto_expose_new_tables`, change separado pre-2026-10-30) y el refactor del editor (STEP 2).

#### Scenario: Anon select explícito de draft_config

- GIVEN evento `published` y cliente con rol `anon`
- WHEN ejecuta `select("draft_config")` sobre `events`
- THEN la DB rechaza con error 42501 (privilege de columna)
- AND `select("id, status, published_config")` sigue resolviendo sin error

#### Scenario: Anon select=* omite draft_config

- GIVEN evento `published` y cliente con rol `anon`
- WHEN ejecuta `select("*")` sobre `events`
- THEN el resultado no incluye la columna `draft_config` (outcome observable de PostgREST, no una garantía declarada del sistema)

#### Scenario: Authenticated sin rol admin lee 0 filas

- GIVEN cliente `authenticated` sin `app_metadata.role='admin'` y evento `published`
- WHEN ejecuta `select("draft_config")`
- THEN retorna 0 filas por filtrado RLS row-level — NO error 42501 (la columna sigue concedida a `authenticated`)

#### Scenario: Anon en ruta del editor

- GIVEN un anon solicita `/admin/events/:id/edit` de un evento `published`
- WHEN la página evalúa el gate de autorización ANTES de ejecutar el fetch de datos
- THEN responde 404 sin `editor-shell`
- AND el payload del 404 NO contiene `draft_config`

#### Scenario: Admin lee draft_config

- GIVEN cliente `authenticated` con rol admin y evento existente
- WHEN ejecuta `select("draft_config")`
- THEN lee la columna sin error (regresión: protege contra revocar del rol equivocado)