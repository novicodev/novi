# Delta for public-event-onboarding

## MODIFIED Requirements

### Requirement: Conceptual Unnumbered Navigation

The wizard MUST expose conceptual, unnumbered navigation: **Tipo de evento → Tu evento → Información → Brief de diseño → Assets → Revisar → Crear proyecto**. The UX MUST NOT expose internal step numbering. Brief and assets MUST be linear append stages after the event route and MUST NOT become event `NavigationGraph` nodes.
(Previously: navigation ended at Revisar → Crear proyecto.)

#### Scenario: Continuous labels are conceptual
- GIVEN a visitor mid-flow
- WHEN the visitor reads progress or section headers
- THEN labels identify event, brief, assets, review, and creation without “Paso N” copy

### Requirement: Back Navigation Never Loses Data

The wizard MUST preserve all entered event answers, brief values, and staged asset metadata when navigating backward, forward, or re-entering a section. State remains draft-only and persisted truth is created only after final server validation.
(Previously: only event answers were covered.)

#### Scenario: Back from assets preserves brief
- GIVEN a visitor entered brief values and staged an optional asset
- WHEN they return to event information and advance again
- THEN the brief values and asset metadata remain present

### Requirement: Wizard State Is Not Persisted Truth

The wizard MUST treat event, brief, and asset state as a draft validated before persistence. Final submission MUST re-resolve event branching, resolve the exact brief definition/version, validate assets, preserve existing safeguards, and create no records until every boundary passes.
(Previously: final validation covered event answers and invitation configuration only.)

#### Scenario: Invalid brief blocks creation
- GIVEN event sections passed but brief content is malformed or stale
- WHEN the visitor submits review
- THEN the server rejects the request and no project is created

#### Scenario: Valid continuous draft creates the project
- GIVEN valid event answers, a valid V2 brief, and zero or more allowed assets
- WHEN the visitor confirms “Crear proyecto”
- THEN the atomic client creation path succeeds and the success view is shown
