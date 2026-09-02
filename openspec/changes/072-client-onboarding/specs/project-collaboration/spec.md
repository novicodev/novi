# Delta for project-collaboration

## MODIFIED Requirements

### Requirement: Project Asset Metadata

Assets MUST belong to a project and store safe metadata including storage path, filename, MIME type, byte size, uploader attribution when available, and timestamps. Paths MUST be generated and contained within `projects/{projectId}/`; clients MUST NOT supply another project's prefix. MIME, size, count (maximum five per onboarding submission), authorization, and idempotency MUST be enforced server-side. Onboarding upload failures MUST remove objects whose metadata was not committed. Invitation asset paths under `events/{eventId}/...` MUST remain unchanged.
(Previously: only admin uploads and per-file path/MIME/size validation were specified.)

#### Scenario: Client asset is contained after creation
- GIVEN a valid public onboarding submission with an allowed image
- WHEN project creation succeeds
- THEN metadata and object path reference only the newly created project

#### Scenario: Boundary and limit rejection leaves no artifact
- GIVEN traversal, a foreign prefix, an oversized/disallowed file, or more than five files
- WHEN the server validates the asset operation
- THEN it rejects without metadata or storage objects

#### Scenario: Failed metadata cleans up the object
- GIVEN an object was uploaded but its metadata insert or transaction fails
- WHEN the operation aborts
- THEN the object is deleted and no asset row remains

### Requirement: Admin Collaboration UI

The admin UI MUST separate brief, tasks, activity, and assets from invitation editing, show loading/error/empty states, and expose no public collaboration route. It MUST show project status separately from event publication status and render client-created V2 briefs and assets without changing invitation publication behavior.
(Previously: the UI covered admin-created collaboration data only.)

#### Scenario: Client-created project renders collaboration sections
- GIVEN a project created with a valid V2 brief and optional assets
- WHEN an admin opens it
- THEN brief and asset sections show the stored data while task/activity empty states remain valid
