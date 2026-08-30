# public-event-onboarding Specification

## Purpose
Wizard público guiado multi-step de captura de evento en `/request`: cards visuales de tipo de evento, navegación conceptual sin numeración, campos filtrados por definición/capacidades, y creación del project draft completo. Reemplaza los campos de evento del `ProjectForm` como intake público canónico (ADR-0008). Creado vía `event-onboarding` (2026-08-28).

## Requirements

### Requirement: Visual Event-Type Selection Screen

The public wizard MUST open with a visual card selection screen for the event type: Boda / Cumpleaños / XV / Bautizo / Otro. Selecting a card MUST set the wizard's event type and drive `getEventFormDefinition(eventType)` for the subsequent steps. The type screen is the ONLY single-choice screen — remaining steps group related answers per section.

#### Scenario: Type card drives the definition

- GIVEN a visitor on `/request`
- WHEN they select the "Boda" card
- THEN the wizard stores `eventType="boda"` and renders sections from the `boda` merged definition

#### Scenario: All five cards are offered

- GIVEN a fresh wizard session
- WHEN the type screen renders
- THEN exactly Boda, Cumpleaños, XV, Bautizo and Otro cards are visible with stable e2e anchors

### Requirement: Conceptual Unnumbered Navigation

The wizard MUST expose conceptual, unnumbered navigation: **Tipo de evento → Tu evento → Información → Revisar → Crear proyecto** (ADR-0008). The UX MUST NOT expose internal "Paso 1/2/4" naming in any visible copy. Step/section ids may exist internally but MUST NOT surface as user-facing text.

#### Scenario: Sections labeled conceptually

- GIVEN the wizard mid-flow
- WHEN the visitor reads the section header or progress affordance
- THEN labels read "Tu evento" / "Información" / "Revisar" — never "Paso 1" / "Paso 2" / "Paso 4"

### Requirement: Back Navigation Never Loses Data

The wizard MUST preserve all entered answers when the visitor navigates back to a previous section and forward again. Wizard state (zustand draft-answers store + per-step RHF forms with manual `safeParse`) is ephemeral — NOT persisted truth; the persisted truth is created only at final submit via `form_answers` (ADR-0008). No data loss on back-nav, reload within the session, or step re-entry.

#### Scenario: Back then forward preserves answers

- GIVEN answers entered in "Información" (e.g. message, hosts)
- WHEN the visitor goes back to "Tu evento" and returns
- THEN the earlier answers are still present in the form

#### Scenario: Non-applicable fields never block

- GIVEN a package without a capability (e.g. no RSVP)
- WHEN the corresponding section renders
- THEN the capability-gated field disappears and its absence never blocks validation

### Requirement: Capability-Driven Field Visibility

The wizard MUST render ONLY the fields that survive `filterFormDefinition(def, capabilities)` for the selected package — non-applicable fields disappear per form definition and package capabilities (ADR-0008). A field hidden by definition or capabilities MUST NOT be required and MUST NOT appear in the submitted answers.

#### Scenario: Hidden field excluded from submission

- GIVEN a package lacking the `photos` capability
- WHEN the wizard submits
- THEN no `photos` answer key is present in the answers tree

### Requirement: Wizard State Is Not Persisted Truth

The wizard MUST treat its state as a draft validated before persistence: wizard state → final validation → RPC → `form_answers` → project/event (ADR-0008). Final validation MUST re-run against `EventFormAnswersSchema` (and the strict `InvitationConfigSchema` boundary server-side) immediately before the project is created — earlier per-step validations are NOT sufficient.

#### Scenario: Final validation re-runs at submit

- GIVEN a wizard where all steps passed individually
- WHEN the visitor submits in "Revisar" and a field became invalid meanwhile (e.g. cleared)
- THEN validation re-runs and the project is NOT created until the tree is valid

#### Scenario: Submit creates the complete draft

- GIVEN a valid answers tree and honeypot/idempotencyKey intact
- WHEN the visitor confirms "Crear proyecto"
- THEN `createProjectDraft` v2 creates customer→order→project→event and the visitor lands on the success screen with slug + secure draft link

### Requirement: Replaces ProjectForm Event Fields

The wizard MUST replace the event-capture fields of the existing `ProjectForm` on `/request` as the canonical public intake (ADR-0008 decision 2: ONE capture system). `RequestForm` (asesoría → `service_requests`) MUST remain frozen and untouched. e2e anchors MUST be updated in-slice (repo convention): `create-project-draft.spec.ts` MUST pin the new wizard anchors (type cards, section labels, "Crear proyecto", success/slug testids) so the public flow stays regression-covered.

#### Scenario: ProjectForm event fields replaced

- GIVEN the current `ProjectForm` with raw event fields
- WHEN the wizard ships
- THEN the wizard is the event-capture surface; the old event-field markup is removed and e2e anchors point at the wizard

#### Scenario: RequestForm untouched

- GIVEN the asesoría funnel
- WHEN the wizard ships
- THEN `RequestForm` and its `submitServiceRequest` flow behave exactly as before

#### Scenario: e2e updated in-slice

- GIVEN the wizard replacing the ProjectForm event fields
- WHEN `create-project-draft.spec.ts` runs
- THEN its anchors match the wizard (updated in the same slice), keeping the public draft-creation flow green