# slug-collision Specification

## Purpose
Generación determinística de slugs con auto-sufijo (`salome-port`, `salome-port-2`, …) y la UNIQUE constraint de DB como fuente de verdad (nunca un SELECT previo). `projects.slug` es el espacio de slugs primario; `events.slug` legacy sigue resolviendo vía dual-resolution en la vista `published_invitations`. Creado vía `sprint1-sales-machine` (2026-08-28).

## Requirements

### Requirement: Deterministic Slug Generation with Auto-Suffix

The system MUST generate project slugs deterministically with an automatic collision suffix: `generateUniqueProjectSlug(base, existsFn?)` takes `base = generateSlug(input)` (existing: lowercase, strip diacritics, non-alnum→`-`, fallback `'evento'`) and loops `base`, `base-2`, `base-3`, … returning the first available string. The optional `existsFn(slug)` is a short-circuit optimization ONLY, never authoritative. The generator MUST handle a base that already ends in `-N` and MUST keep producing suffixes past 10 collisions.

#### Scenario: Collision chain yields suffix sequence

- GIVEN base `salome-port` and an `existsFn` that reports it taken
- WHEN `generateUniqueProjectSlug` runs
- THEN it returns `salome-port-2`, then `salome-port-3`, … for consecutive collisions; up to 10 collisions yields `salome-port-11`

#### Scenario: ExistsFn is not trusted

- GIVEN an `existsFn` that lies (returns false for a taken slug)
- WHEN the slug is inserted
- THEN the DB UNIQUE constraint is the real guard (see next requirement), not the pre-check

### Requirement: DB UNIQUE Constraint as Collision Source of Truth

`projects.slug` MUST carry a UNIQUE index (`idx_projects_slug_unique`) and MUST be the single source of truth for collisions — the system MUST never trust a prior SELECT. The `create_project_draft` RPC MUST catch `unique_violation` (23505) inside its transaction and retry the insert with the next `-N` suffix (`v_attempt` loop). Any race is resolved by the constraint, not by a pre-check. This supersedes the current `createEvent` behavior (which returned `SLUG_TAKEN` with no suffix).

#### Scenario: RPC retries on 23505

- GIVEN a published project with slug `salome-port`
- WHEN a new submit generates base slug `salome-port`
- THEN the RPC inserts `salome-port-2` and returns it; exactly 1 row exists per slug

#### Scenario: UNIQUE index enforced at rest

- GIVEN two rows with the same `projects.slug`
- WHEN a second insert is attempted
- THEN Postgres rejects with 23505 (index verified live)

### Requirement: Legacy Event Slug Dual-Resolution

The existing `events.slug` UNIQUE behavior MUST be preserved for legacy invitations. The public `published_invitations` view MUST union the legacy branch (`events` rows where `project_id IS NULL`, `status='published'`) with the new projects branch (`projects.slug`), so both slug spaces resolve publicly while new projects own the unique `projects.slug`.

#### Scenario: Both slug spaces resolve

- GIVEN a legacy event `events.slug='valentina-xv'` and a new project `projects.slug='salome-port'`
- WHEN `/[slug]` resolves via `published_invitations`
- THEN both URLs render their own published content; collision slugs `base`/`base-2` resolve to distinct projects