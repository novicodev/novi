# event-onboarding-branching Specification

## Purpose

Define safe conditional navigation without changing canonical answer ownership.

## Requirements

### Requirement: Versioned Closed DAG Definition

The registry MUST optionally expose a versioned DAG with stable IDs, `start`, reachable terminal `revisar`, ordered edges, and no cycles. Definitions without edges MUST remain linear and registry-trusted.

#### Scenario: Valid branching definition resolves

- GIVEN a registered versioned definition with `start`, ordered edges, and terminal `revisar`
- WHEN the definition is loaded
- THEN the evaluator resolves a route using that version

#### Scenario: Linear definition falls back

- GIVEN a definition with no edges or a pre-branching draft
- WHEN onboarding resolves navigation
- THEN the linear wizard is used

### Requirement: Closed Predicate Language

Predicates MUST be limited to `equals`, `in`, `all`, and `any`, reading normalized answers only. Arbitrary expressions, `eval`, executable transforms, client definitions, and unknown operators MUST NOT be evaluated.

#### Scenario: Predicate selects an edge

- GIVEN normalized answer `event.type="boda"` and an `equals` predicate
- WHEN the evaluator visits the node
- THEN the ordered edge is selected

#### Scenario: Unsafe predicate is rejected

- GIVEN an edge containing `eval` or an unknown operator
- WHEN graph validation runs
- THEN the definition is rejected

### Requirement: Deterministic Evaluation and Validation

The evaluator MUST be pure and deterministic: identical version, answers, event type, and capabilities MUST yield identical path, navigation, reachable IDs, and terminal status. Validation MUST reject cycles, missing nodes, dangling edges, ambiguous priorities, and dead ends.

#### Scenario: Client and server agree

- GIVEN identical trusted definition, version, answers, and capabilities
- WHEN client and server evaluate
- THEN path and reachable fields match exactly

#### Scenario: Invalid graph cannot run

- GIVEN a cyclic graph or a node with no valid outgoing edge before `revisar`
- WHEN registry validation runs
- THEN the graph is rejected and compatibility fallback applies

### Requirement: Reachability Controls Requiredness and Submission

Only capability-visible fields on the resolved path MAY be required or submitted. The server MUST re-resolve from `start`, reject unreachable keys, and NOT trust client route claims.

#### Scenario: Abandoned branch is excluded

- GIVEN answers for a branch that is no longer reachable after a decisive answer changes
- WHEN final validation and submission run
- THEN those answers cannot reach transforms or RPC

#### Scenario: Tampered path is rejected

- GIVEN a client submits an `activePath` that differs from server resolution
- WHEN the server validates
- THEN it rejects unreachable fields

### Requirement: Stale Answer Cleanup

When a decisive answer changes, the client MUST recompute from `start`, clear abandoned fields, and show a discard notice. `form_answers` MUST remain flat and canonical; route metadata MUST be additive only.

#### Scenario: Branch change clears stale data

- GIVEN a previously answered branch becomes unreachable
- WHEN the decisive answer changes
- THEN stale fields are removed from the submitted tree and the user can continue on the new route

#### Scenario: Back uses real history

- GIVEN the user has visited nodes on a resolved route
- WHEN the user selects Back
- THEN navigation follows visited-node history and preserves answers still reachable

### Requirement: Executable Contract Coverage

The change MUST include hermetic unit tests for evaluation, parity, validation, reachability, and cleanup; integration tests for pre-RPC rejection and atomicity; and E2E tests for branching, Back, review, anchors, accessibility, and fallback. Tests MUST run with `pnpm test`.

#### Scenario: Unit contract catches divergence

- GIVEN the same fixture definition, answers, and capabilities
- WHEN client and server evaluator tests run
- THEN both produce the same path and reachable field set

#### Scenario: End-to-end branch safety is covered

- GIVEN a visitor changes a decisive answer after completing a branch
- WHEN the E2E and integration suites submit
- THEN stale fields are absent, review shows the effective route, and the server rejects tampering
