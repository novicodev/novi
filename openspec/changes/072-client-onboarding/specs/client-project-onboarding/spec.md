# client-project-onboarding Specification

## Purpose

Public `/request` journey that appends a declarative design brief and optional client assets to the existing event intake, then creates one project atomically.

## Requirements

### Requirement: Single Linear-Append Wizard

The public wizard MUST run `Event intake → Design brief → Assets → Review → Project` in one shell. The event `NavigationGraph` MUST remain the sole source of event reachability; brief and assets MUST be appended linearly. Back navigation MUST preserve event answers, brief answers, and staged-file metadata.

#### Scenario: Client completes the continuous journey
- GIVEN a client has completed the resolved event route
- WHEN the client advances through brief, assets, and review
- THEN the same wizard renders each section and exposes one final project action

#### Scenario: Back navigation preserves both domains
- GIVEN event answers and brief values were entered
- WHEN the client navigates backward and forward
- THEN both values and staged asset metadata remain unchanged

### Requirement: Fail-Closed Server Submission

The server MUST resolve the submitted event definition/route and brief definition by registered id and version, validate all payloads again, and reject any unknown, stale, unreachable, unauthorized, or malformed input before persistence. Client validation MUST NOT be trusted as authorization.

#### Scenario: Stale brief definition is rejected
- GIVEN the client submits an unavailable or unsupported brief version
- WHEN the server validates the request
- THEN it returns a validation error and creates no project, row, or object

#### Scenario: Unreachable event answer is rejected
- GIVEN an answer belongs to a branch not reachable from the submitted intake
- WHEN the server re-resolves the event route
- THEN it rejects the request before the creation RPC

### Requirement: Bounded Client Asset Submission

Client assets MUST be optional and staged only in the browser draft/FormData until final submission; binary files MUST NOT be treated as localStorage truth. The server MUST enforce at most five files, 10 MiB per file, an allowed MIME vocabulary, generated project-owned paths under `projects/{projectId}/`, containment, idempotency, and cleanup after any metadata failure. Anonymous clients MUST NOT receive broad bucket access or choose a project prefix.

#### Scenario: Valid optional assets are owned by the new project
- GIVEN a valid browser draft stages zero to five allowed files in memory/FormData
- WHEN atomic creation succeeds
- THEN each object and metadata row is under the newly created project's prefix

#### Scenario: Invalid or repeated upload is safe
- GIVEN a file exceeds a limit, has a disallowed MIME/path, or repeats an idempotency key
- WHEN the server handles the submission
- THEN it rejects or returns the original result without unauthorized objects or duplicate projects

### Requirement: Atomic Review-to-Project Creation

Review MUST be read-only and derived from the current draft. Final persistence MUST atomically create customer, order, project, event, separate `form_answers`, separate brief content, asset metadata, and creation activity; any failure MUST leave no partial rows or storage objects.

#### Scenario: Review confirmation creates complete data
- GIVEN the server validates the event, V2 brief, and optional assets
- WHEN the client confirms creation
- THEN all required records commit together and the success view receives the project result

#### Scenario: Metadata failure rolls back files and rows
- GIVEN an object upload succeeds but metadata or the transaction fails
- WHEN creation aborts
- THEN uploaded objects and inserted rows are removed and no partial project is exposed

## Non-goals

Brief branching, resumable cross-reload staging, collaboration, project memberships/RBAC, realtime, service-request conversion, and automatic invitation generation remain out of scope.
