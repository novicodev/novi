# Design: Project Brief and Internal Collaboration

Novi is currently the project, intake, brief, and production-coordination system. Invitation generation/publication is an existing adjacent capability, not an MVP requirement for this change. The MVP adds a private admin workspace and makes the existing creation path explicit: `createProject` creates the project, its event, an initial project brief, and the creation audit entry in one transaction.

## Architecture Decisions

| Area | Decision | Rejected alternative and rationale |
|---|---|---|
| Creation | One guided flow: event intake, then project brief; backend owns `Project -> Event(form_answers)` and `Project -> ProjectBrief(content)` writes | Two products or implicit mirroring would split the user journey and create competing sources of truth |
| Brief | One current `project_briefs` row per project; typed columns plus bounded `content jsonb` | Copying event answers or storing every field as JSON |
| Definition vs revision | `definition_id` and `definition_version` identify the brief schema; `revision` is the saved-data optimistic-concurrency counter | Using revision as schema identity makes old data impossible to validate safely |
| Lifecycle | Project states end at `approved`; Event/Invitation owns publication state | Project `published` conflates production approval with public release |
| Activity | Minimal append-only audit record: `project_id`, `actor_user_id`, `event_type`, `metadata`, `occurred_at` | Sequence/event sourcing is unnecessary; add a stable tie-breaker only if implementation ordering requires it |
| Implementation metadata | Keep `project_invitation_implementations` as a small Astro-neutral abstraction for `astro` now and `novi` later | Generic adapters, handoff provenance, and automatic service-request flows are deferred |

## Data and Flows

Add an imperative migration with `project_briefs`, `project_tasks`, `project_activity`, `project_assets`, and `project_invitation_implementations`. The implementation table needs only validated `kind`, optional `route_ref` and `deployment_ref`, actor, and timestamps. No `project_handoffs` table. `project_briefs` includes `project_id` as its PK/FK, definition identity, `revision`, stable title/summary/dates, bounded content, and audit timestamps. Enforce one current row with the PK and compare `revision` on update.

```mermaid
sequenceDiagram
 actor A as Admin
 participant W as Create-project flow
 participant S as Project service/action
 participant DB as Supabase transaction
 A->>W: Complete event intake
 W->>W: Show project brief as consecutive step
 W->>S: form_answers + brief content
 S->>DB: create project + event + brief + activity
 DB-->>S: project workspace DTO
 S-->>W: project ready for production
```

```mermaid
flowchart LR
 P[Project: draft | ready | in_progress | review | approved]
 E[Event: draft | published]
 I[Invitation/publication]
 P -. independent lifecycle .- E
 E --> I
 P --> B[Project brief]
 P --> A[Admin activity]
```

Valid combinations include `Project approved + Invitation unpublished` and `Project in_progress + Invitation published`; neither state silently changes the other. Event onboarding remains authoritative for `form_answers` and its transform to `invitation_config`; legacy `draft_config`, published snapshots, and `events/{eventId}/...` assets remain untouched by brief edits. A future `service_request -> project` flow is a separately designed feature, not a generic adapter capability in this MVP.

## Security and Compatibility

| Surface | anon/non-admin | Admin |
|---|---|---|
| Projects, briefs, tasks, metadata | No rows or writes | Scoped CRUD through authenticated actions |
| Activity | No read/write/update/delete | Read and append only |
| Project assets | Denied | Project-prefix CRUD with MIME/size checks |
| Existing public invitations | Existing policy only | Existing policy unchanged |

Enable RLS and explicit grants on every new public table. Use `app_metadata` for admin authorization, never editable `user_metadata`; retain the server gate before fetching. Storage paths are project-contained and signed URLs are short-lived. Existing projects, legacy events, empty answers, invitation publication, and public routes remain compatible; no backfill or status rewrite is allowed. Correct the current project status constraint/public view so publication is event-owned while preserving legacy public resolution.

## Rejected Alternatives and Rollout

- Generic handoff/adapter infrastructure: rejected because normal creation is a known transaction and future request conversion needs its own reviewed semantics.
- Event sourcing or mandatory sequence numbers: rejected; activity is an audit log, not the source of truth.
- Invitation generation in the MVP: rejected; production coordination must work before an invitation is published.

1. **Foundation:** migration, RLS/grants, brief definition/validation, createProject transaction, unit/integration tests.
2. **Workspace:** brief revision conflicts, approved lifecycle transitions, independent event publication indicators, admin routes and empty states.
3. **Collaboration:** tasks, assets, minimal activity timeline, implementation metadata, containment and append-only tests.
4. **Documentation:** ADR and `features/projects/README.md`; explicitly document the consecutive create flow and lifecycle split.

Rollback disables routes/actions first, then removes only new tables/policies/storage after audit. Remaining decisions are the exact brief field catalog/version, content and asset limits, transition rollback rules, and whether implementation metadata is shown in the first workspace UI.
