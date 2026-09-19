# ADR 0016: Shared Runtime is the only development release

- Status: accepted
- Date: 2026-09-18

## Context

`catalina-xv@1` and `isabella-jardin-luz@1` were experimental runtime
implementations. They are not production invitations and therefore do not
carry a compatibility obligation. Retaining their renderers, selector entries,
fixtures and browser journey would make the in-development product appear to
support releases that should not be selected or published.

## Decision

The release registry contains only `shared-runtime@1`. Runtime draft saving,
building, previewing and publishing accept only the Shared Runtime draft
contract. The experimental implementation directories and their dedicated
tests are removed.

The public `/<slug>` route remains intentionally unchanged. It belongs to the
separate published-config/template pipeline and is not evidence of support for
a runtime release. This decision does not migrate, delete, or reinterpret
stored data; an old bespoke runtime document is simply no longer renderable by
the runtime registry.

## Consequences

- New development projects have one selectable and publishable runtime path.
- A future bespoke release must be introduced as a new, explicitly reviewed
  registry entry with its own compatibility decision.
- If production bespoke snapshots are ever discovered, their preservation must
  be planned before a release is reintroduced; there is no implicit fallback.
