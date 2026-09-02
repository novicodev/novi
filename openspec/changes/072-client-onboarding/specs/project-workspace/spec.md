# Delta for project-workspace

## MODIFIED Requirements

### Requirement: Guided Creation and Admin Boundary

The workspace MUST expose one admin create-project UX for existing/admin flows: event intake, consecutive brief, and review. The public `/request` client flow MAY use the same domain contracts through its narrowly scoped server submission action, but it MUST NOT grant workspace reads, edits, task/activity access, or broad project access. All workspace routes/actions MUST authenticate before reads, require `app_metadata.role = 'admin'`, and validate server-side; non-admin access MUST fail closed.
(Previously: all guided creation routes and actions were admin-only.)

#### Scenario: Non-admin workspace access is denied before fetch
- GIVEN anon or authenticated non-admin access
- WHEN any workspace route or action is requested
- THEN access is denied without project-owned data

#### Scenario: Public submit does not open workspace access
- GIVEN an anon client with a valid onboarding payload
- WHEN it invokes the public submission action
- THEN only the scoped creation result is returned and workspace data remains inaccessible

### Requirement: Workspace RLS

RLS and explicit grants MUST fail closed for projects, briefs, tasks, activity, assets, and implementation metadata. Anon/non-admin clients MUST receive no rows and no writes; authenticated admins MAY access only scoped project records. The narrowly scoped public submission MAY use trusted server execution after validation, without exposing service credentials. Storage MUST enforce project containment and the admin boundary for later management; invitation paths remain unchanged.
(Previously: all assets and project writes were admin-only with no public submission exception.)

#### Scenario: Anonymous reads remain denied
- GIVEN an anon client and a project-owned row or asset
- WHEN it selects or downloads the resource directly
- THEN the request returns no data or an authorization error

#### Scenario: Admin workspace remains usable
- GIVEN an authenticated admin and an owned project
- WHEN the admin opens its workspace
- THEN valid project records and assets are accessible according to existing policies
