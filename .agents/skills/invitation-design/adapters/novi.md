# Novi Adapter

The core skill owns design reasoning and quality gates. Novi owns canonical data, capabilities, persistence, rendering constraints, and publication.

## Mandatory pre-write verification

Before writing to Novi:

1. Inspect the current repository rather than relying on remembered paths.
2. Verify affected onboarding/project-brief definitions, invitation validation, template contracts, actions/RPCs, storage rules, lifecycle, public route, and publication predicate as applicable.
3. Use live Novi validation and operations; do not recreate platform rules inside the skill.
4. Treat dated, archived, stub, or in-flux documentation as evidence, not authority.
5. If a required contract has drifted, stop the affected platform write and report the mismatch rather than guessing.

Map `facts`, `preferences`, and `designPlan` to currently verified Novi concepts. Do not create a second persisted brief or put creative decisions into factual fields merely because the existing schema lacks a matching property.

An incomplete or changing onboarding does not block an invitation draft. Use the trustworthy inputs available outside or inside Novi, avoid persisting them into an incompatible schema, and verify only the platform surfaces affected by the requested work. Missing data blocks publication or dependent capabilities only when the live contract requires it.

## Component discovery

Consult `src/invitations/library/catalog.ts` only after Creative Direction, Section Choreography, and the four questions. The catalog is an inventory, not a renderer, and it can lag behind: `src/invitations/kit/` is the source. For scene-based XV designs, `llevar-a-novi/references/piezas.md` maps each need to its piece. Its `composition/reference/study-only` entries are for analysis, not direct reuse.

Inspect a cataloged source before relying on it: status describes present confidence, not permanent approval. Keep new high-identity composition local unless it later meets the promotion criteria.

## Publication safeguard

A prototype, a registered template, a public demo, and a design on sale are four separate facts; `crear-invitacion/references/direcciones.md` says where to verify each. Prices and collections are the owner's decision, never inferred from the design.

Never infer that a project lifecycle status publishes an event. Verify the live publication predicate, event status, validation result, and public route. Do not bypass missing facts or validation.

## Canonical skill source

`.agents/skills/invitation-design/` in this repository is the single editable source. Any user-level discovery location must point to this directory through a symbolic link. Never patch both copies or keep a manually synchronized fork. After changing the skill, validate the canonical directory and verify the discovery link resolves back to it.
