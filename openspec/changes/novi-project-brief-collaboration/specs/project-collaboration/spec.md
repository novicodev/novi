# project-collaboration Specification

## Purpose

Lightweight admin-only tasks, append-only activity, project-owned assets, and collaboration indicators.

## Requirements

### Requirement: Lightweight Tasks

Tasks MUST belong to a project and contain bounded title/description, status, timestamps, and optional `assignee_user_id`. Assignee is informational in MVP, MAY be reassigned, and MUST NOT grant authorization. Deleted or unavailable users MUST render as unassigned without deleting task history.

#### Scenario: Create and reassign task
- GIVEN an admin project and an unassigned task
- WHEN the admin assigns then reassigns it
- THEN the task remains one record with the latest assignee and activity records describe both changes

### Requirement: Minimal Append-only Activity

`project_activity` MUST be a minimal append-only audit log with `project_id`, `actor_user_id`, `event_type`, `metadata`, and `occurred_at`. It is not event sourcing and MUST NOT be the source of truth or require a central sequence. Clients MUST NOT update or delete entries; metadata MUST be bounded and exclude secrets, credentials, and unnecessary PII. Ordering MAY use `occurred_at`; a stable tie-breaker MAY be added only if implementation ordering requires it.

#### Scenario: Activity records change
- GIVEN an admin changes a task status
- WHEN the transaction succeeds
- THEN one activity entry records project, actor, event type, occurred time, and bounded safe metadata

#### Scenario: Activity mutation is denied
- GIVEN an existing activity entry
- WHEN any client attempts to edit or delete it
- THEN the database/action rejects the operation and the entry is unchanged

### Requirement: Project Asset Metadata

Assets MUST belong to a project and store safe metadata including storage path, filename, MIME type, byte size, and timestamps. Paths MUST be contained within a project-owned prefix; MIME and size limits MUST be enforced server-side. Invitation asset paths under `events/{eventId}/...` MUST remain unchanged.

#### Scenario: Asset stays within project boundary
- GIVEN an admin uploads an allowed image for project P
- WHEN metadata and storage are created
- THEN the path is under P's prefix and references only that project

#### Scenario: Traversal or disallowed upload
- GIVEN path traversal, an oversized file, or a disallowed MIME type
- WHEN the server validates the asset operation
- THEN it rejects without metadata or object creation

### Requirement: Admin Collaboration UI

The admin UI MUST separate brief, tasks, activity, and assets from invitation editing, show loading/error/empty states, and expose no public collaboration route. It MUST show project status separately from event publication status.

#### Scenario: Empty collaboration sections
- GIVEN a project with no tasks, activity, or assets
- WHEN the admin opens it
- THEN each section renders a clear empty state without failing the page

## Non-goals and Migration

Comments, mentions, notifications, realtime, time tracking, workflow automation, customer collaboration, project RBAC, event sourcing, and activity sequencing are non-goals. New tables are additive; no collaboration backfill is required. Existing invitation objects and paths are never renamed or moved.
