# ADR 0012: Invitation Runtime vertical slice

- Status: accepted
- Date: 2026-09-05

## Context

Novi must gradually host custom invitation implementations without changing the
legacy renderer at `/<slug>` or turning bespoke implementations into editor
templates. Catalina XV is the first and only implementation in this slice.

## Decision

The new public surface is `/i/[slug]`. It reads `published_runtime` through the
security-invoker `published_invitations` view. Authoring is stored separately in
`runtime_draft`; publishing validates it and copies a snapshot into
`published_runtime`.

The runtime contract contains only confirmed event/content/assets/guest data and
capabilities needed to render. It does not mirror database rows, editor state,
layout variants, or component styling. It may snapshot a small set of resolved
theme tokens from the invitation configuration; these are presentation values,
not a generic styling API, and each implementation retains ownership of its
composition and fallbacks.

Implementations are selected by an exact `implementationKey@version`. The
registry has one literal loader per release. There is no `latest` fallback and
no import path assembled from database input. Breaking implementation changes
require a new version; an already published release remains resolvable.

The responsibility boundary is:

1. Confirmed facts become `InvitationData`.
2. Repeatable behavior becomes headless Invitation Kit logic.
3. Bespoke composition and presentation stay inside the versioned implementation.

The runtime remains server-first. The route, data loading, metadata, theme,
content and composition render on the server. Only guest context, countdown,
music playback and RSVP interaction cross a client boundary.

## Consequences

- The existing `InvitationRenderer`, `TemplateId`, editor and `/<slug>` route
  remain unchanged.
- `project_invitation_implementations` is not a code registry.
- Adding a release requires an explicit registry entry and a versioned folder.
- The registry can code-split implementations because each entry owns a literal
  dynamic import.
- Catalina keeps its visual components and CSS locally; the kit exposes behavior,
  not forced visual variants.
- The admin runtime control selects an allowlisted release explicitly. Rebuilding
  a draft retains that release, so one project cannot silently inherit another
  project's composition.
- A runtime snapshot may override its implementation's color and typography
  defaults with the event's configured tokens. Missing tokens keep the exact
  implementation defaults.
- The first schema is intentionally narrow and will evolve only from evidence
  gathered while migrating real invitations.

## Deferred

Visual editing, runtime analytics, asset administration, generic visual
components, bulk migration, dashboards and a second implementation are outside
this decision.
