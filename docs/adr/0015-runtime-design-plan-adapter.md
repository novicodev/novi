# ADR 0015: Runtime design-plan adapter

- Status: accepted
- Date: 2026-09-18

## Context

Project briefs are private, versioned creative input. Shared Runtime accepts a
small, closed rendering contract. Passing a brief through to a public runtime
would expose unbounded prose, references and preferences, and would let a
client indirectly control composition or styling.

## Decision

`resolveDesignPlan` is a pure, server-owned adapter. It accepts a registered
brief identity and revision, project capabilities, and invitation-use assets
with explicit consent. It first resolves and validates the exact brief
definition (`brief-v1`, `brief-v2`, or `brief-v3`) and then maps only its
closed vocabulary to a cataloged `layoutKey`, plan key, variants, theme preset,
design preferences, ordered runtime capabilities, and asset roles.

The mapping is deterministic. Unknown brief definitions, invalid revisions,
unknown capabilities, unconsented/reference assets, and more than 24 assets
fail closed. The first authorized asset is the hero and remaining assets are
gallery entries; no client value can choose a component, section order, CSS,
token override, route, storage path, URL, or asset role.

The adapter result records bounded provenance: the approved-runtime-brief
source, a one-based representation of the brief revision, and definition identity. The Shared Runtime builder
persists the resolved plan and the public runtime provenance fields in
`runtime_draft`; it copies only the already-resolved document snapshot at
publication. It never copies `title`, `summary`, free style text, reference
URLs, original asset paths, or raw brief content into `published_runtime`.

## Consequences

- Editing a brief after publication cannot change its published snapshot.
- Rebuilding from identical inputs creates the same design decision.
- Adding a brief version or a layout tuple requires an explicit registry and
  adapter review; it is not a free-text styling mechanism.
- Runtime construction, database writes, media publication and compensation
  remain owned by their respective subsequent runtime issues.
