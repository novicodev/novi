# Proposal: Project Brief and Internal Collaboration

## Intent
Add an admin workspace for project lifecycle, brief, tasks, activity, and assets while preserving `project -> event -> invitation` and enabling Astro later.

## Scope
### In Scope
- Separate `project_briefs` storage, status transitions, and admin routes/actions.
- Tasks with optional `assignee_user_id`, append-only activity, and project asset metadata/paths.
- API abstraction reusable by Astro.

### Out of Scope
- Customer access, memberships, project RBAC/RLS, realtime, comments, notifications, automation, payments, CRM.
- Renaming/generalizing `EventFormDefinition`; only define `ProjectBriefDefinition` conceptually.

## Capabilities
### New Capabilities
- `project-workspace`: lifecycle and transition validation.
- `project-brief`: canonical storage, definition, validation, editing.
- `project-collaboration`: tasks, activity, assets.

### Modified Capabilities
- `commercial-hierarchy`: add project-owned relations without changing project/event semantics.
- `event-onboarding`: preserve `events.form_answers` as canonical event answers and `invitation_config` as derived/transitional.
- `invitation-editor`: preserve legacy drafts and invitation assets.

## Approach
`project_briefs` is canonical, not `events.form_answers`, `invitation_config`, or `service_requests.message`. Put stable/filterable data in columns (project FK, status, title/summary, dates, timestamps, definition/version); put evolving data in one bounded `content jsonb`, validated server-side by `ProjectBriefDefinition`. Do not mirror keys or copy invitation answers. Request/event handoff is an explicit adapter with provenance.

Keep `projects.status` distinct from `events.status`; preserve legacy `project_id IS NULL` events and `{}` answers. Validate writes/transitions server-side. Reuse Storage with project paths and ownership metadata; keep `events/{eventId}/...` unchanged. MVP uses the admin gate; RLS denies anon/non-admin access and is tested before future roles.

## Affected Areas
| Area | Impact | Description |
|---|---|---|
| `supabase/migrations/` | New | Tables, indexes, grants/RLS. |
| `src/lib/actions/`, `src/lib/validation/` | New/Modified | CRUD, transitions, schemas, adapters. |
| `src/app/(admin)/admin/`, `src/lib/storage/` | New/Modified | Workspace and asset abstraction. |
| `openspec/specs/`, `docs/adr/` | New/Modified | Contracts and rationale. |

## Risks
| Risk | Likelihood | Mitigation |
|---|---|---|
| Brief becomes second answers store | High | Separate table, one JSON boundary, explicit adapters. |
| RLS/asset leakage | High | Admin-only policies, containment tests, unchanged legacy paths. |
| Scope exceeds budget | Med | Stack brief; workspace/status; tasks/activity/assets slices. |

## Rollback Plan
Ship additively; disable workspace navigation/actions, then remove only unused new tables/policies in a reviewed migration. Never rewrite existing event blobs/assets.

## Documentation Impact
- [ ] No changes required
- [x] ADR: brief ownership, structured/JSON boundary, and admin-only security.
- [x] Project/admin feature documentation when implemented.

## Dependencies
- Existing Supabase Auth, Storage, project/event schema.

## Success Criteria
- [ ] Admin can edit a validated brief, transition status, manage tasks/activity/assets, and see legacy empty states.
- [ ] Onboarding, publication, legacy drafts, and invitation assets remain unchanged; anon/non-admin access is denied.
- [ ] Work is delivered as stacked slices under 400 changed lines each.
