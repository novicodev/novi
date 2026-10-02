# public-event-onboarding Specification

> Commercial acquisition and package capability authority are superseded by [base-addons-activation](../base-addons-activation/spec.md) / ADR 0024. Historical storage and unaffected legacy contracts remain preserved.

## Purpose
`/request` es el único canal público de adquisición: `RequestForm` → `service_requests.status=new`. El wizard declarativo (definición, branching, capabilities, raunds) vive en el onboarding PRIVADO `/start/:token`, donde el cliente convertido completa `events.form_answers` + `invitation_config` derivado, `project_briefs` V2 y `project_assets` con checkpoints reanudables. Creado vía `event-onboarding` (2026-08-28), migrado a privado vía `private-request-project-onboarding` (2026-09-02, ADR-0011).

## Requirements

### Requirement: /request crea solo solicitudes

`/request` MUST mostrar `RequestForm` y crear únicamente `service_requests.status=new` con referencia opaca, consentimiento y WhatsApp opcional. MUST NOT crear `customers/projects/events/briefs/assets` ni exponer el wizard de onboarding en la ruta pública.

#### Scenario: Public request stays isolated
- GIVEN un visitante en `/request`
- WHEN envía `RequestForm` válido
- THEN se crea una fila `new` con `public_ref` y no existe proyecto/evento/brief asociado

### Requirement: Private wizard declarativo en /start/:token

El onboarding privado MUST usar `wizardDefinition(eventType, capabilities)` (supersede + `filterFormDefinition`), `evaluateWizardRoute` / `NavigationGraph` (predicates `equals/in/all/any`) y filtrado por `packages.capabilities` del proyecto ya creado. El tipo de evento está fijado por el proyecto; no hay pantalla de selección de tipo en la ruta privada.

#### Scenario: Capability filter hides fields
- GIVEN un proyecto con paquete sin `rsvp`
- WHEN el wizard privado renderiza la sección que contiene `rsvp`
- THEN el campo no se muestra y su ausencia nunca bloquea validación ni checkpoint

#### Scenario: Branching declarativo
- GIVEN definición `boda` con grafo `large-party` vs `intimate-party` según `guestCount`
- WHEN el cliente responde `120`
- THEN la ruta incluye `large-party`, excluye `intimate-party`, y respuestas fuera de ruta son rechazadas server-side

### Requirement: Checkpoints reanudables por sección y revisión de revisión

Cada sección MUST guardar atómicamente vía `save_project_onboarding_checkpoint` con `current_step`, `form_answers`, columnas operativas, `invitation_config` derivado y `project_briefs`. El checkpoint es reanudable entre dispositivos. Conflictos de `revision` MUST retornar `REVISION_CONFLICT` sin sobrescribir.

#### Scenario: Checkpoint and resume
- GIVEN un cliente guarda la sección "Tu evento" y cierra el navegador
- WHEN reabre `/start/:token`
- THEN `getProjectOnboarding` retorna `form_answers` y `current_step`, el wizard se posiciona en la siguiente sección

#### Scenario: Revision conflict
- GIVEN dos pestañas con `revision=3`
- WHEN ambas guardan con `expectedRevision=3` y la primera comiteia
- THEN la segunda recibe `REVISION_CONFLICT` y debe recargar

### Requirement: Brief V2 completo y assets con eliminación

El paso de brief MUST usar `ProjectBriefDefinitionV2` completo (title, summary, visualPreferences, palette, typography, references, desired/avoid, freeStyle) con validación `ProjectBriefContentSchemaV2`. Assets: 0–5 archivos, 10 MiB, MIME allowlist, contención `projects/{projectId}/assets/`, eliminación scope por token.

#### Scenario: Brief validation
- GIVEN un brief sin `summary`
- WHEN se guarda
- THEN checkpoint rechaza con error de validación

#### Scenario: Asset delete
- GIVEN un asset del proyecto
- WHEN el cliente llama `deleteProjectOnboardingAsset` con token válido
- THEN se borra de Storage y `project_assets`; un asset de otro proyecto retorna NOT_FOUND

### Requirement: Finalización draft→ready

La finalización MUST revalidar ruta, respuestas requeridas, brief y `invitation_config`; la transacción `save + completed + draft→ready + client_onboarding_completed` es atómica e idempotente. Reabrir no retrocede estados beyond `draft`.

#### Scenario: Completion
- GIVEN evento + brief V2 válidos y `project.status=draft`
- WHEN `completeProjectOnboarding` con `expectedRevision` válido
- THEN `project.status=ready` y `access.status=completed`

### Requirement: Rate limiting tokenizado y observabilidad sin PII

Acciones tokenizadas MUST rate-limitar por hash de token (20 req/min), fail-closed, observable con `hashPrefix` + código + latencia, sin PII/IP/contenido.

### Requirement: Replaces ProjectForm Event Fields (preservado)

El wizard declarativo reemplaza los campos de evento del antiguo `ProjectForm` como captura canónica (ADR-0008). `RequestForm` permanece sin cambios. E2E `private-request-onboarding.spec.ts` cubre la secuencia completa `/request → calificación → conversión → /start/:token`.
