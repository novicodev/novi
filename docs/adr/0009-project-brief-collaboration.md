# ADR-0009: Project Brief and Internal Collaboration (canonical project brief, independent lifecycle, admin-only workspace, Astro-neutral implementation metadata)

**Status**: Accepted

**Date**: 2026-09-01

**Context**

Novi is the project, intake, brief, and production-coordination system. Since `sprint1-sales-machine` (ADR-0007), a project is the commercial/production unit (`customer → order → project → event`), and since `event-onboarding` (ADR-0008) the event's onboarding answers are canonical in `events.form_answers` with `invitation_config` as a derived render projection. What was missing was a canonical **project-level brief** and an internal **collaboration workspace** — a private, admin-only place to hold the brief, drive the project through production, and coordinate tasks/assets/implementation metadata without coupling any of it to invitation publication.

Several permanent decisions shape this workspace, so they need a record that outlives the change:

1. **`project_briefs` is canonical project-level brief data, not a copy.** The project brief describes the production engagement itself. It must never be a duplicate of `events.form_answers` (onboarding answers), `events.invitation_config` (render projection), or `service_requests.message` (intake lead). Each of those keeps its own canonical home (ADR-0007/ADR-0008); the brief is a separate, project-scoped record.
2. **Project lifecycle is independent from the Invitation publication lifecycle.** `projects.status` ends at `approved`; `published` is not a project state. Event/Invitation owns publication. Project approval does not publish an invitation; publishing an invitation does not approve a project. Coupling them would make production approval and public release the same action.
3. **One current `project_briefs` row per project, with definition identity + revision OCC.** `project_id` is the PK/FK (at most one current row). `definition_id`/`definition_version` identify the brief schema; `revision` is the saved-data optimistic-concurrency counter. Using `revision` as schema identity would make old data impossible to validate safely.
4. **`project_invitation_implementations` is a small, Astro-neutral metadata record.** Its validated `kind` is `astro` (now) or `novi` (later), plus optional `route_ref`/`deployment_ref`, actor, timestamps. It is descriptive metadata — not an adapter, handoff, authorization grant, or publication trigger.
5. **The MVP workspace is admin-only.** No project memberships, no project RBAC, no realtime collaboration. Authorization is a server-side admin gate (`app_metadata.role = 'admin'`) plus deny-by-default anon/non-admin RLS.
6. **Minimal append-only activity.** `project_activity` is a bounded audit log (`project_id`, `actor_user_id`, `event_type`, `metadata`, `occurred_at`). Not event sourcing, not a source of truth, no central sequence; metadata excludes secrets, credentials, and unnecessary PII.
7. **Project-scoped assets.** `project_assets` store safe metadata and are contained under a project-owned prefix; MIME/size enforced server-side. Invitation asset paths under `events/{eventId}/...` remain untouched.
8. **No generic handoffs.** Normal creation is a known transaction; a future `service_request → project` flow is a separately designed feature, not a generic adapter in this MVP.
9. **`EventFormDefinition`, `form_answers`, and `invitation_config` are preserved.** `ProjectBriefDefinition` is a separate declarative registry and must not rename or generalize `EventFormDefinition`. Brief edits never write event/onboarding/invitation columns.

**Decision**

1. **New `project_briefs` table, one current row per project.** `project_id uuid PK/FK → projects(id)`. Typed columns for stable/filterable values (title, summary, dates); one bounded `content jsonb` for evolving brief content validated by `ProjectBriefDefinition`. `definition_id` + `definition_version` identify the schema; `revision integer` is incremented on each save and compared for optimistic concurrency (a stale `revision` fails the write without overwriting the current row). The create-project transaction writes `Project`, `Event(form_answers)`, `ProjectBrief(content)`, and the creation activity entry together.

2. **`projects.status` is independent of publication.** Project states: `draft`, `ready`, `in_progress`, `review`, `approved`. `published` is not a project state (enforced by a `NOT VALID` CHECK so legacy rows are preserved and no DML rewrites history; new INSERT/UPDATE of `published` fails). Transitions are server-validated and actor-attributed. Event/invitation publication owns public state. Valid combinations include `approved + unpublished` and `in_progress + published`.

3. **New `project_tasks` table.** Bounded title/description, status (`pending`/`in_progress`/`done`/`cancelled`), timestamps, optional `assignee_user_id`. Assignee is informational in the MVP — it grants no authorization, may be reassigned, and reassignment is recorded in the activity feed. The MVP ships **no user catalog**: `auth.users` is not treated as a readable catalog, so a set assignee renders as a stable short identifier (first 8 chars of the uuid) and a null assignee renders unassigned ("Sin asignar"). Deleted/unavailable-user resolution is a documented future requirement that needs a user catalog the MVP deliberately does not ship; deleting a task never deletes its history.

4. **New `project_activity` table (append-only).** `project_id`, `actor_user_id`, `event_type`, bounded `metadata`, `occurred_at`. Clients cannot update or delete entries (denied by action and RLS). Metadata is bounded and excludes secrets/credentials/unnecessary PII. Ordering by `occurred_at`; no central sequence required.

5. **New `project_assets` table + Storage containment.** Metadata: storage path, filename, MIME, byte size, timestamps, project FK. Paths are contained under a project-owned prefix; MIME/size enforced server-side; no partial object/row on failure. Invitation asset paths under `events/{eventId}/...` are unchanged.

6. **New `project_invitation_implementations` table.** Validated `kind ∈ {astro, novi}`, optional `route_ref`, optional `deployment_ref`, `actor_user_id`, timestamps. Purely descriptive — never an adapter, handoff, or publication trigger.

7. **Admin-only security.** All routes/actions gate on the authenticated admin role **before** any fetch (the server gate never creates a service-role client on failure). `app_metadata` is the authorization source, never editable `user_metadata`. RLS + explicit grants fail closed on all new public tables: anon/non-admin get no rows and no writes; authenticated admins get scoped CRUD. Activity is read+append only. Storage enforces project containment and the same admin boundary; signed URLs are short-lived. Trusted server actions may use service role without exposing it to clients.

**Why (the non-obvious part)**

- **The brief is the third canonical home, not a copy of the event.** ADR-0008 settled that `form_answers` (answers) and `invitation_config` (projection) are distinct and unidirectionally synced. The project brief is yet another distinct record: it describes the production engagement (title/summary/dates + bounded content), not the client's answers and not the render projection. Making it a copy would recreate the "two sources of truth with no winner" problem ADR-0008 explicitly forbids.
- **Lifecycle independence keeps production and publication separate.** Project `approved` means "production-approved"; Invitation `published` means "publicly released". They are orthogonal real-world events. Conflating them forces every approval to become a public release (or vice versa). Keeping `published` out of the project state makes the boundary explicit and DB-enforced (fail-closed).
- **`revision` as OCC counter, not schema version.** Schema identity lives in `definition_id`/`definition_version` so old data stays validate-able. `revision` is purely a concurrent-write guard; incrementing it and comparing on update is the cheap, correct way to reject stale overwrites (atomic, affected-row-verified).
- **Admin-only is the correct MVP security surface.** The workspace is internal production tooling. Memberships/RBAC/realtime would expand the auth and multi-tenant surface before the workspace's value is proven. A single admin gate + deny-by-default RLS is the minimum-privilege sweet spot, consistent with ADR-0007's SECURITY INVOKER + service-role-only pattern.
- **No user catalog means short-id assignee rendering.** Resolving a real display name requires treating `auth.users` as a readable catalog and handling deleted users — a feature, not a prerequisite, for the MVP. The stable short id keeps the task record complete (the uuid is stored) while keeping the UI safe and deterministic when a user is later deleted.

**Consequences**

- Positive: project-level brief, production status, tasks, activity, assets, and implementation metadata live in one private admin workspace with a single security model.
- Positive: existing onboarding, invitation editing/publication, and legacy events (`project_id IS NULL`) keep working; `events/{eventId}/...` asset paths are untouched.
- Positive: publication stays event-owned; a new project can never be `published` (DB-enforced), so the project-linked `published_invitations` branch is legacy-only and fails closed for new rows.
- Negative: project brief, event answers, and invitation projection are three separate records that can drift if a writer bypasses the boundaries — enforced by discipline + server validation, not by a DB constraint (jsonb).
- Negative: assignees show a short id rather than a display name until a user catalog is added (documented future requirement).
- Negative: no memberships/RBAC/realtime means all coordination is admin-only and non-realtime in the MVP.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Project brief = copy of `events.form_answers` / `invitation_config` | No new brief record | Recreates two sources of truth with no winner; conflates production brief with onboarding answers/projection | Brief is a separate canonical home (ADR-0008 principle) |
| `projects.status` includes `published` | Familiar single lifecycle | Conflates production approval with public release; forces approval→publication coupling | Project/event lifecycles are independent |
| `revision` doubles as schema identity | One version number | Old data becomes unvalidate-able; cannot evolve schema independently | `definition_id`/`definition_version` = schema; `revision` = OCC counter |
| Generic `project_handoffs` / adapter infrastructure | One conversion path for all | Premature generality; normal creation is a known transaction | Future request→project flow needs its own reviewed semantics |
| Event sourcing / mandatory sequence numbers for activity | Full audit reconstruction | Overkill; activity is a log, not the source of truth | Minimal append-only log |
| Project memberships / project RBAC / realtime in MVP | Collaborative, per-user access | Expands auth/roles/multi-tenant scope before value proven | Admin-only workspace first |
| Full user-catalog assignee resolution | Real display names | Requires treating `auth.users` as a readable catalog + deleted-user handling | MVP renders stable short id; full resolution is a documented future requirement |

**Related**

- ADR-0007: Commercial Data Model (`projects ≠ events`; `projects.status`; publication owns `events`)
- ADR-0008: Canonical Event-Info Capture (`form_answers` canonical, `invitation_config` derived; `EventFormDefinition` preserved)
- ADR-0004: Private-First Intake Separated from Events (`service_requests.message` is not the canonical project brief)
- Change: `novi-project-brief-collaboration` (specs `project-brief`, `project-workspace`, `project-collaboration` new; `commercial-hierarchy`, `event-management`, `invitation-editor`, `service-request-intake` modified)
- Implementation anchors: `supabase/migrations/*` (project_briefs, project_tasks, project_activity, project_assets, project_invitation_implementations, projects_status_no_published), `src/lib/project-brief/`, `src/lib/project-workspace/`, `src/lib/actions/{create-project,project-brief,project-tasks,project-activity,project-assets,project-implementations}.ts`, `src/lib/storage/project-assets.ts`, `src/app/(admin)/admin/projects/`
