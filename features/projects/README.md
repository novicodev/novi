# Feature: Projects

Domain for the Novi project production/coordination workspace: the canonical **project brief**, the independent **project lifecycle**, and the admin-only **internal collaboration** surface (tasks, append-only activity, project-scoped assets, Astro-neutral implementation metadata). This is the private admin workspace that sits beside — and never replaces — the invitation editor (`features/invitations`), event onboarding (`form_answers`), or public invitation publication.

**Status**: MVP (`novi-project-brief-collaboration` + `072-client-onboarding` superseded by ADR-0011 `private-request-project-onboarding`). This document is the domain contract for the change's specs (`project-brief`, `project-workspace`, `project-collaboration`) and ADR-0009/0010. Public client journey `Event intake → Design brief V2 → Assets → Review → Project` via `POST /request` wizard (`WizardShell` linear-append `brief`/`assets`/`review`), `createClientProject` FormData + `create_client_project` RPC (atomic, `client_onboarding_submissions` idempotency, `projects/{id}/assets/` containment), and read-only review snapshot — **superseded by ADR-0011**: `/request` now creates only `service_requests`; hierarchy creation is admin `qualified → converted` + `project_onboarding_access` with private onboarding at `/start/:token`; the public wizard path is deprecated and retained only for reference/tests.

## Capabilities (from change specs)

| Capability | Description |
|---|---|
| `project-brief` | Canonical project-level brief. One current `project_briefs` row per project (`project_id` PK/FK). Stable values in typed columns (title/summary/dates); evolving content in one bounded `content jsonb` validated by `ProjectBriefDefinition`. `definition_id`+`definition_version` identify the schema; `revision` is the saved-data optimistic-concurrency counter. Never copies to event/request fields (ADR-0009). |
| `project-workspace` | Admin-only workspace with independent lifecycles. `projects.status` ∈ `draft \| ready \| in_progress \| review \| approved` — `published` is **not** a project state (DB-enforced, `NOT VALID` CHECK; legacy rows preserved). Transitions server-validated + actor-attributed; Event/Invitation owns publication. Valid combos include `approved + unpublished` and `in_progress + published`. One create-project flow: event intake → consecutive project brief → review (creates Project + Event `form_answers` + ProjectBrief + creation activity in one transaction). |
| `project-collaboration` | Lightweight admin collaboration: `project_tasks` (bounded, informational assignee), `project_activity` (minimal append-only audit log), `project_assets` (contained metadata + Storage), `project_invitation_implementations` (Astro-neutral `astro|novi` descriptive metadata). |

## Security boundary

- **Admin-only.** Every route/action gates on `app_metadata.role = 'admin'` **before** any fetch — the server gate never creates a service-role client on failure. `app_metadata` is the authorization source, never editable `user_metadata`.
- **RLS fails closed** on all new public tables: anon/non-admin get no rows and no writes; authenticated admins get scoped CRUD. Activity is read + append only. Trusted server actions may use service role without exposing it to clients.
- **No public collaboration route.** The workspace is reachable only under `(admin)/admin/projects`. The public `/[slug]` surface is untouched (reads only `published_config`, ADR-0007/0008).
- Out of scope for the MVP: memberships, project RBAC, realtime, comments, notifications, customer access, generic `project_handoffs`, request→project conversion.

## Architecture

```
src/app/(admin)/admin/projects
  ├─ page.tsx                       # Project list (project + event status badges)
  ├─ new/                           # Create-project flow (event intake → brief → review)
  └─ [id]/page.tsx                  # Workspace (also renders client-created V2 briefs and legacy empty-brief states):
      ├─ ProjectStatusForm          #  - lifecycle transition (server-validated; no published)
      ├─ BriefEditForm              #  - brief edit (typed cols + bounded content, revision OCC)
      ├─ Event reference (read-only)→ /admin/events/[id]/edit
      ├─ TaskSection                #  - tasks (list/create/filter/status/delete, informational assignee)
      ├─ Activity feed              #  - append-only read-only log (newest first)
      ├─ AssetSection               #  - project-contained uploads (MIME/size server-side)
      └─ ImplementationSection      #  - astro|novi descriptive metadata (no publication)
```

**Independent lifecycles** — project status and event publication never silently change each other:

```
Project: draft → ready → in_progress → review → approved   (no `published`)
Event:   draft → published                                  (invitation-owned publication)
```

Approving a project does not publish the invitation; publishing an invitation does not approve the project. The workspace surfaces both states and a divergence banner when they differ.

**Data ownership (ADR-0009)** — three distinct canonical homes, never duplicated:

| Record | Canonical for | Never |
|---|---|---|
| `project_briefs` | the production brief (title/summary/dates + bounded content) | event answers / invitation config |
| `events.form_answers` | the client's onboarding answers (ADR-0008) | the brief |
| `events.invitation_config` | the render projection (derived, ADR-0008) | the brief |

Brief edits never write `form_answers`, `invitation_config`, `draft_config`, or published snapshots. `EventFormDefinition`, `form_answers`, and `invitation_config` are preserved unchanged.

## Server actions (`"use server"`)

All actions run a pre-fetch admin gate, validate with the shared Zod schemas (`src/lib/project-brief/schemas.ts` — no `"use server"` file exports non-async values), and return `ActionResult<T>`.

- `create-project.ts` — `createProjectWithBrief` (single transaction: Project + Event `form_answers` + ProjectBrief + creation activity; no invitation/request mirroring).
- `project-brief.ts` — `createProjectBrief`, `updateProjectBrief` (definition validation, revision OCC, empty state).
- `project-tasks.ts` — `createProjectTask`, `updateProjectTask`, `deleteProjectTask` (atomic via `mutate_project_task` RPC; every change appends activity).
- `project-activity.ts` — `listProjectActivity` (append-only read; update/delete denied).
- `project-assets.ts` — `listProjectAssets`, `uploadProjectAsset` (containment, MIME/size), `deleteProjectAsset`.
- `project-implementations.ts` — `listProjectImplementations`, `createProjectImplementation`, `deleteProjectImplementation` (kind `astro|novi`, optional refs; no publication/auth behavior).

## Assignee rendering (MVP interpretation, ADR-0009)

The MVP ships **no user catalog** (`auth.users` is not treated as a readable catalog). `assignee_user_id` is informational — it grants no authorization and may be reassigned (reassignment recorded in the activity feed). Rendering:

- `assignee_user_id == null` → **"Sin asignar"** (unassigned).
- `assignee_user_id` set → a **stable short identifier** (`Responsable: <first 8 chars of the uuid>`). The raw uuid is never rendered.

Deleted or unavailable users render as this same short id — there is no display-name resolution and no broken reference. Full user-catalog resolution (deleted/unavailable-user handling) is a **documented future requirement** deferred beyond the MVP; deleting a task never deletes its history.

## Routing

- `app/(admin)/admin/page.tsx` — Dashboard (KPIs, próximos pasos, actividad reciente).
- `app/(admin)/admin/projects/page.tsx` — project list (list + status badges + link to create).
- `app/(admin)/admin/projects/new/page.tsx` — `CreateProjectForm` (event intake → brief → review, direct internal flow with razón).
- `app/(admin)/admin/projects/[id]/page.tsx` — workspace (status, brief, event ref, tasks, activity, assets, implementations, onboarding access). Sub-sections are Client components (`*Section.tsx` / `BriefEditForm.tsx` / `ProjectStatusForm.tsx`).
- `app/start/[token]/page.tsx` — onboarding privado (wizard por token, checkpoints reanudables, `draft → ready`).
- `app/(admin)/admin/events/page.tsx` — redirect → `/admin/projects` (lista legacy).
- `app/(admin)/admin/layout.tsx` — admin nav `Dashboard` (`/admin`) · `Solicitudes` (`/admin/requests`) · `Proyectos` (`/admin/projects`).

## Storage

Project assets live under a project-owned prefix (contained path), with MIME/size enforced server-side and no partial object/row on failure. Invitation asset paths under `events/{eventId}/...` are **unchanged** (see `features/invitations`). Signed URLs are short-lived.

## Validation rules

- Brief: `ProjectBriefDefinition` resolves `definition_id`/`definition_version`; unknown/malformed/over-limit content fails closed with field-level errors, nothing persisted; stale `revision` rejected (OCC).
- Lifecycle: transitions are forward-adjacent only and reject `published`; atomic (status-guard + affected-row verification), actor-attributed.
- Tasks: bounded title/description; status ∈ `pending|in_progress|done|cancelled`; informational assignee.
- Assets: path containment + MIME/size limits; traversal/disallowed upload rejected without metadata/object creation.
- Implementations: `kind ∈ {astro, novi}` only; optional `route_ref`/`deployment_ref`; descriptive only.

## Public client onboarding (072)

The public `/request` wizard is the client intake for `projects`. After the resolved event route (branching graph), the wizard appends `brief → assets → review` linearly; `NavigationGraph` stays event-only. Draft (`briefAnswers`, `stagedAssets` metadata + in-memory `File` map) lives in `WizardShell`/`wizardStore` and serializes only safe metadata (`DraftSnapshot` strips `blob:` objectUrls). `ReviewScreen` renders a read-only snapshot (`review-brief`, `review-assets`) and submits a `FormData` (`customer`, `packageId`, `templateId`, `answers`, `brief {definitionId, definitionVersion, content}`, `idempotencyKey`, `honeypot`, `files[]`) to `createClientProject`.

Server (`src/lib/actions/create-client-project.ts`) re-resolves the event route (`resolveServerOnboardingAnswers`), fail-closes stale `brief-v2` via `resolveDefinition` + `validateBriefSave`, validates the asset batch (`≤5`, `10 MiB`, MIME, name `≤255`, traversal), generates `projects/{projectId}/assets/{uuid}.{ext}` with containment, uploads via `project-assets` (private bucket), and calls the transactional RPC `create_client_project` (`service_role` only, `SECURITY INVOKER`, `search_path=public`, revoked `anon`/`public`/`authenticated`). The RPC atomically creates customer→order→project→event (`form_answers` separate from brief)→brief (`content` revision 0)→assets→`project_activity` and enforces `client_onboarding_submissions.idempotency_hash UNIQUE` (same key → same `project_id`). Failures trigger compensating `storage.remove`.

## Testing notes

- Unit suites: `src/lib/project-brief/*.test.ts`, `src/lib/actions/*.test.ts`, `src/lib/project-workspace/*.test.ts`, `TaskSection.test.tsx`, `src/lib/validation/project.client.test.ts`, `src/lib/storage/project-assets.client.test.ts`.
- Integration: RLS matrix, status/no-published constraint, atomic task RPC (`tests/integration/projects-status-check.test.ts`, `tests/integration/mutate-project-task-rpc.test.ts`, `tests/integration/transition-project-status-rpc.test.ts`, etc.) + client onboarding RPC/service-role-only matrix + admin V2/legacy-empty regressions (`tests/integration/client-onboarding-rpc.test.ts`, `tests/integration/client-onboarding-admin.test.ts`) against the local 553xx stack.
- E2E (Playwright Chromium prod-build :3100): `e2e/create-project-draft.spec.ts` (legacy wizard updated for linear-append) + `e2e/client-onboarding.spec.ts` (journey zero-assets, back-nav preservation, review snapshot, stale-definition fail-closed, idempotency, 404).
- `pnpm build` is a mandatory gate (the `"use server"` non-async export rule is build-time only).

## Next steps

- `sdd-verify` validates Phase 4 (compatibility/docs/release) and the full gate (`pnpm build` + tests + tsc + lint).
- `sdd-archive` consolidates the delta specs (`project-brief`, `project-workspace`, `project-collaboration`, `client-project-onboarding`) into `openspec/specs`.
