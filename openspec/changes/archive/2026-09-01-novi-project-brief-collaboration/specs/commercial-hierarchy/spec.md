# Delta for commercial-hierarchy

## ADDED Requirements

### Requirement: Project-Owned Workspace Relations

The existing `projects` table MUST remain the commercial unit and MUST gain additive relations to the canonical `project_briefs` and collaboration records. These relations MUST NOT replace `orders`, `events`, package/template decisions, or the existing project status contract. Project-owned records MUST be private to admins under the same private-first boundary.

#### Scenario: Relations preserve hierarchy
- GIVEN a project with an order and event
- WHEN a brief, task, activity entry, or asset is added
- THEN each record references the project without changing order, event ownership, or event publication status

#### Scenario: Public hierarchy remains private
- GIVEN an anon client
- WHEN it queries project-owned workspace tables
- THEN no rows or sensitive columns are returned

### Requirement: Independent Lifecycle Indicators

Project lifecycle status MUST be displayed and filtered independently from event/invitation publication status. Project status MUST exclude `published`; event/invitation owns publication. Derived indicators MUST not be writable client fields or alter the existing `published_invitations` surface. Both `approved` plus unpublished and `in_progress` plus published are valid combinations.

#### Scenario: Project and event statuses diverge safely
- GIVEN a project in `review` with a draft event
- WHEN the admin views the project
- THEN both statuses are shown distinctly and the public invitation remains unpublished

#### Scenario: Publication does not change project status
- GIVEN an `in_progress` project with an event ready for publication
- WHEN the invitation is published
- THEN the project remains `in_progress` and only event/invitation publication state changes

## Migration and Non-goals

Migration is additive and idempotent. Existing projects, orders, events, legacy null `project_id` events, invitation publication, and catalog behavior require no backfill or status rewrite. Customer access, memberships, project RBAC, payments, CRM, generic handoffs, and future service-request conversion remain out of scope.
