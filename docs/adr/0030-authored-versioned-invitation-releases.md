# ADR 0030: Authored, reusable invitation releases

- Status: accepted for implementation by #296; commercial visual acceptance pending
- Date: 2026-10-14
- Issues: #133, #296, operational consumer #278

## Decision

Share canonical data, commercial authorization, behavior, storage publication,
approval and routes. Permit a reusable design to own JSX and isolated CSS.
The registry explicitly contains `shared-runtime@1` and `rosa-ceremonial@1`,
with literal imports. This supersedes only ADR-0016's single-development-release
restriction. It evolves ADR-0018's closed ownership model to release-specific
schemas. It does not redefine Shared's DesignConfig or migrate snapshots.
ADRs 0025–0028 and CompositionPlan/SectionFrame remain Shared's renderer policy.

The exact pair implementationKey/version identifies a renderer and its schema;
`schemaVersion` alone does not. Rosa v1 is XV, America/Bogota, Tul floral, two
palettes and two typography presets. One reception, optionally preceded by one
ceremony, determines compact/ceremonial sequence. No ordered sections input.
Only consented scoped project hero media or versioned Novi artwork is supported.
Music, gallery, envelope opening and Novi RSVP are not executable in this release.

PublicFacts, content, capabilities and asset reference schemas reuse the existing
nonvisual contracts. Rosa's design and provenance schemas remain independent.
Its compiler takes corrected canonical answers and `RosaProductionSettings`,
without a creative brief. Capability gates share the existing resolver with an
explicit release-support set. Shared keeps its original input and layout checks.

## Boundary with #278

`RosaProductionSettingsSchema` is the typed integration interface submitted for review in this PR: revision,
exact release, variant, palette, typography, heroFocalPoint. No facts, contacts,
asset paths or CSS belong there. `compileRuntimeConfig` accepts an exact release
and the corresponding canonical sources. #278 owns trusted selection, persistence,
revision/concurrency control and workspace editing. The first PR establishes
these types for review; changing their persistence or defaults needs that review.

This delivery does not read a draft as editable settings or guess a recipe from
the commercial demo, a brief/world, customer, project or slug. Existing generation
actions still select Shared until #278 provides a trusted settings source.
Their validation, lifecycle, compensation, loader and preview boundaries support
both authored documents now. A Rosa draft offered to Shared generation/approval
cannot match a fresh Shared compilation and is rejected as stale. Operational
Rosa generation/approval/publication from the workspace is #278's deliverable.

The existing `project_mode=shared-runtime` continues to identify the runtime
pipeline, not an implementation. Both releases use `runtime_draft`,
`published_runtime`, the gated view, authenticated preview and `/<slug>`.
Unknown/invalid releases fail closed. No alternative production URL or lifecycle.

## Conservation policy

A release includes its JSX/CSS, preset semantics, artwork and local font binaries,
not just JSON. Keep v1 files and their paths available for existing snapshots.
A redesign requires v2, a separate literal registry entry and explicit selection;
never overwrite v1 assets to change the look of historical snapshots. Security,
a11y and defect fixes preserving accepted meaning may ship with regressions.

Compiled A/B JSON fixtures and asset SHA-256 snapshots pin source/configuration
and binary interpretation. Browser captures record responsive appearance and
intentional substitutions. Updating these baselines requires a reviewed reason;
a JSON version cannot promise immutable pixels across browser/font engines.
Do not remove historical Shared/transitional/legacy regression coverage.

## Assets and visual acceptance

Rosa demo background has no commercial reuse proof in its README. It remains
untouched and unregistered. The release uses a newly authored vector floral/tul
composition; this is an intentional difference requiring visual review. Local
font files include their original OFL licenses and sources in the asset record.
No real person's image or client media is copied. Two synthetic QA projects are
not evidence for #181's Shared-shell diversity or #278's operational pilot.

## Data/operations impact

No migration, table, RLS, storage policy, environment or production change.
Storage still copies approved media to opaque paths and compensates failure.
Settings freshness fingerprints include revision and content; #278 must bind
source mutation to stale approval and concurrency before operational rollout.
