# Delta for service-request-intake

## ADDED Requirements

### Requirement: Service Requests Remain Separate

`service_requests` MUST remain the intake record and `message` MUST NOT become the canonical project brief. The MVP MUST NOT provide a service-request-to-project flow, generic handoff, adapter, or automatic synchronization. Public intake MUST NOT read or mutate projects, briefs, events, tasks, activity, or assets.

#### Scenario: Public request stays isolated
- GIVEN an anonymous visitor submits a valid service request
- WHEN the request is persisted
- THEN no project brief, project, event, task, activity, or asset is created implicitly

#### Scenario: Project creation does not consume a request
- GIVEN an admin uses the create-project flow
- WHEN event intake and the project brief are reviewed
- THEN the flow creates only Project, Event, ProjectBrief, and creation activity records; service-request conversion remains deferred

## Migration and Non-goals

Existing requests require no message-to-brief backfill and retain their current status, notes, and optional event association. Customer self-service, request automation, notifications, and automatic synchronization are out of scope.
