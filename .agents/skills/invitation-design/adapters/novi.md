# Novi Adapter

This adapter translates core contracts to the current Novi implementation. The core skill remains platform-agnostic: it owns facts, visual systems, assets, resilient implementation, and QA. Novi owns persistence and publication.

## Mandatory pre-write verification

Before any write:

1. Inspect `/home/emflocar/novi` and locate the current action, schema, validation, storage, lifecycle, and publication code.
2. Verify referenced paths, schema fields, RPCs, and status transitions actually exist and match the requested operation.
3. Use Novi's live validation and RPC/action rather than recreating its logic in the invitation skill.
4. If a contract has drifted or is unavailable, stop the platform write, report the mismatch, and use the standalone implementation path only when that is within the assignment.

Documentation marked stub, pending, in-flux, or dated is descriptive evidence—not authority.

## Translation boundary

| Core concept | Novi responsibility |
|---|---|
| `facts`, `preferences`, `designPlan` | Map to the currently verified brief/form schema; do not coerce unknown facts into values |
| Semantic placeholders | Preserve marker keys in the implementation/brief where the current schema supports them; otherwise list them in delivery |
| Asset manifest | Store only through the verified asset API and its current MIME/size/path rules |
| Implementation contract | Record the verified route/deployment reference through the current implementation API |
| QA report | Use current project/task/activity facilities if available; do not assume lifecycle implies publication |

## Publication safeguard

Never infer that a project lifecycle status publishes an event. Verify the live publication predicate, event status, and public route before publishing. If they conflict, do not guess a status transition or bypass validation.

## Existing historical notes

The prior adapter at `references/novi-adapter.md` is retained as historical orientation only. It must not be used as a write contract without the pre-write verification above.
