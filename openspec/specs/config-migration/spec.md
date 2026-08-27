# config-migration Specification

## Purpose
`config_version` embebida en el blob con un migrador puro y forward-only en los 3 boundaries de lectura de DB; rutas de render permissive preservadas; estado explícito de config inválida reemplaza el reset silencioso del draft. Strictness multi-issue solo en el boundary de guardado del editor. Source of truth creado vía `novi-component-definition-layer` (2026-08-27); decisiones en ADR-0006.

## Requirements

### Requirement: Pure Migrator at Read Boundaries
A pure function `(blob: unknown) => { config, migrated }` MUST run at exactly the 3 DB read boundaries: `edit/page.tsx` loader, `publishEvent`, `[slug]/page.tsx` published read. Migration MUST be forward-only (v0 → v1; v0 = blob lacking `config_version`) and hermetically unit-testable (node-env vitest).

#### Scenario: v0 blob migrates
- GIVEN a published blob without `config_version`
- WHEN read at any boundary
- THEN result is `{ config: {...blob, config_version: 1}, migrated: true }`

#### Scenario: v1 passthrough
- GIVEN a blob already at v1
- WHEN migrated
- THEN `migrated: false` and config deep-equals the input

#### Scenario: Boundaries wired exhaustively
- GIVEN the three read call sites
- WHEN reviewed/integration-exercised
- THEN each parses through the migrator; no other path parses raw blobs

### Requirement: Permissive Render Paths, Strict Save Boundary
Render/publish paths MUST stay permissive (Zod default semantics: unknown keys stripped, defaults filled) — a stray key MUST NOT 404 a public page nor fail publish. Strict multi-issue validation MUST exist ONLY at `updateDraftConfig`.

#### Scenario: Stray key renders
- GIVEN a published blob containing an unknown key
- WHEN `/[slug]` renders
- THEN the page renders (key stripped by schema); publishing a stray-key draft succeeds

### Requirement: No Silent Draft Reset
`edit/page.tsx` MUST NOT silently replace an unparsable draft with the template `defaultConfig`. After the migrator runs, an invalid config MUST surface an explicit invalid-config state (user informed; no data silently discarded). CHAR-002 invariants MUST hold: auth gate before draft fetch; `draft_config` never anon-readable.

#### Scenario: Invalid draft explicit
- GIVEN a draft failing migration+parse
- WHEN the edit page opens
- THEN an explicit invalid-config state is shown; `defaultConfig` is NOT silently written

#### Scenario: CHAR-002 preserved
- GIVEN the edit loader
- WHEN it fetches the draft
- THEN the authorized-client gate precedes the fetch and anon access to `draft_config` is unchanged
