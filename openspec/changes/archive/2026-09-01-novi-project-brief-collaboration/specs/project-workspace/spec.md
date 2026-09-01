# project-workspace Specification

## Purpose

Admin-only workspace preserving independent `project -> event -> invitation` lifecycles.

## Requirements

### Requirement: Independent Project Lifecycle

`projects.status` MUST be one of `draft`, `ready`, `in_progress`, `review`, or `approved`; `published` is not a project state. Transitions MUST be server-validated and actor-attributed. Event/invitation publication owns public state and MUST NOT be coupled to project approval. Valid combinations include `approved` with unpublished invitation and `in_progress` with published invitation.

#### Scenario: Project approval does not publish
- GIVEN an admin project in `review` with an unpublished event
- WHEN the project becomes `approved`
- THEN only project status changes and the event/invitation remains unpublished

#### Scenario: Publication does not approve
- GIVEN an `in_progress` project whose event is eligible for publication
- WHEN the invitation is published
- THEN project status remains `in_progress`

### Requirement: Guided Creation and Admin Boundary

The workspace MUST expose one create-project UX: event intake, consecutive project brief, and review. Routes/actions MUST authenticate before reads and require `app_metadata.role = 'admin'`; server validation MUST run before writes. Non-admin access MUST fail closed.

#### Scenario: Non-admin is denied before fetch
- GIVEN anon or authenticated non-admin access
- WHEN any workspace route or action is requested
- THEN access is denied without project-owned data

### Requirement: Project Implementation Metadata

`project_invitation_implementations` MUST be an MVP, Astro-neutral entity whose validated `kind` is `astro` or `novi`. It MAY contain only `kind`, optional `route_ref`, optional `deployment_ref`, `actor_user_id`, and timestamps. It is descriptive metadata, not an adapter, handoff, authorization grant, or publication trigger.

#### Scenario: Metadata does not alter publication
- GIVEN an admin records valid Astro implementation metadata
- WHEN the workspace reads the project
- THEN event status, invitation publication, and public routing are unchanged

### Requirement: Workspace RLS

RLS and explicit grants MUST fail closed for projects, briefs, tasks, activity, assets, and implementation metadata. Anon/non-admin clients MUST receive no rows and no writes; authenticated admins MAY access only scoped project records. Trusted server actions MAY use service role without exposing it to clients. Storage MUST enforce project containment and the same admin boundary.

## Non-goals and Migration

Generic `project_handoffs`, adapter infrastructure, future service-request-to-project conversion, customer access, memberships, project RBAC, realtime, comments, notifications, automation, payments, and CRM are out of scope. Existing projects, null project links, and publication state receive no backfill or rewrite.
