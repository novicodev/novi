# Delta for event-onboarding

## MODIFIED Requirements

### Requirement: Capability-Filtered Definition Resolution

The system MUST filter the trusted `EventFormDefinition` against package capabilities and resolve its optional versioned DAG. Gated fields absent from `packages.capabilities` MUST disappear; ungated fields MUST remain. Reachability MUST be evaluated after type and capability filtering, and only reachable visible fields MAY be required or submitted. All tiers MUST share the same definition source.
(Previously: filtering controlled visibility, but navigation was always linear and requiredness was not route-aware.)

#### Scenario: Capability and route filtering compose

- GIVEN a package without `photos` and a route that would otherwise reach that field
- WHEN the definition is resolved
- THEN `photos` is absent and cannot block validation or submission

#### Scenario: Same definition across tiers

- GIVEN Básico, Pro, and Premium with different capabilities
- WHEN each route is resolved
- THEN all use the same registered definition/version; only visible reachable fields differ

### Requirement: Pure Answer Transforms

The system MUST derive structured columns and `invitation_config` only from the server-validated, reachable answer tree. Unreachable or stale branch answers MUST NOT be passed to either transform.
(Previously: transforms were pure and deterministic but did not explicitly filter abandoned branch answers.)

#### Scenario: Transform receives effective answers only

- GIVEN canonical answers containing a stale abandoned-branch key
- WHEN server submission runs
- THEN the transform receives only resolved reachable answers and produces no stale projection

### Requirement: Guided Submission Pipeline

`createProjectDraft` v2 MUST validate the full tree against the route-aware schema, re-resolve the trusted definition/version from `start`, reject unreachable fields, run pure transforms, re-validate `InvitationConfigSchema`, and call RPC v2 atomically. Client navigation claims MUST NOT alter this result.
(Previously: final validation checked the answer tree but assumed linear reachability.)

#### Scenario: Branching draft is accepted

- GIVEN valid answers for the server-resolved path and intact safeguards
- WHEN final submission executes
- THEN only reachable answers are persisted and the atomic draft is created

#### Scenario: Unreachable answer is rejected

- GIVEN a payload containing a field outside the server-resolved path
- WHEN final validation runs
- THEN it returns a validation error and never calls the RPC
