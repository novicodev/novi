# ADR-0011: Solicitud pública, conversión administrativa y onboarding privado

**Status**: Accepted

**Date**: 2026-09-02

**Supersedes**: ADR-0010 (public client onboarding creating projects directly from /request)

**Context**

ADR-0010 hizo que `/request` fuera un wizard público que creaba directamente `customer → order → project → event → brief → assets` en una sola operación atómica (`createClientProject`). El ciclo daba al visitante capacidad productiva inmediata sin calificación administrativa.

El flujo deseado es ahora **private-first end-to-end**:

```
/request → service_request (new) → qualified → conversión admin → project(draft) → /start/:token → checkpoints → ready
```

- `/request` es solo adquisición: `RequestForm` → `service_requests.status=new`, opaco, sin jerarquía.
- La conversión es administrativa y atómica: calificar → crear proyecto `draft`, vincular `project_id`, generar `/start/:token` (hash, sin expiración, reabrible/rotatable/revocable).
- El onboarding privado (`/start/:token`) completa `events.form_answers` + columnas operativas + `invitation_config` derivado, `project_briefs` V2 y `project_assets`, con checkpoints reanudables y validación server-side.
- Finalización `draft → ready` es transaccional e idempotente. No publica invitación.

El cambio `private-request-project-onboarding` migra el intake público de "crea jerarquía" a "solo solicitud", introduce `project_onboarding_access` y mueve el wizard declarativo (branching + capabilities + V2 brief) del público al privado.

**Decision**

1. **`/request` nunca crea jerarquía.** Usa `submitServiceRequest` (service_role, honeypot, rate-limit distribuido) → `service_requests`. `message` permanece referencia comercial, no se copia al brief. No crea `customers/projects/events/briefs/assets`.
2. **`service_requests` incorpora `project_id` (FK nullable, índice único parcial) y estado `converted`.** `event_id` queda solo para compatibilidad histórica. Conversión requiere `qualified`; duplicados devuelven el existente sin nuevo token.
3. **Conversión administrativa atómica vía RPC `convert_service_request_to_project`** (service_role): valida paquete/plantilla vía `package_templates`, crea `customer/order/project(draft)/event(draft)`, inserta `project_onboarding_access(token_hash)`, vincula `project_id`, marca `converted`, registra `project_activity(actor_kind=admin)`.
4. **Creación directa sigue permitida** con razón operativa 10–500 chars (`create_direct_project` → `project_created_directly`).
5. **`project_onboarding_access`**: `token_hash` (sha256, único), `status active|completed|revoked`, `revision` optimistic, `issued_by`, timestamps `last_used_at/completed_at/reopened_at/rotated_at/revoked_at`. Token alta entropía (32 bytes base64url). Reabrir `completed→active` conserva token; rotar crea nuevo token e invalida anterior (incluso desde `revoked`); revocar `active→revoked`. Respuestas indistinguibles para inválido/revocado/anterior. Scope por token.
6. **Onboarding privado comparte definiciones** (`wizardDefinition` + `evaluateWizardRoute` + `filterFormDefinition` + `ProjectBriefDefinitionV2`) pero es operación distinta: no reutiliza `createProjectDraft`. Cada sección persiste vía `save_project_onboarding_checkpoint` (evento + brief + `invitation_config` derivado por `buildCorrectedEventState`). `REVISION_CONFLICT` no sobrescribe.
7. **Finalización** revalida ruta declarativa, respuestas requeridas, brief y `invitation_config`; transacción `checkpoint + completed + draft→ready + client_onboarding_completed(actor_kind=client, source=onboarding)`. Reabrir no retrocede proyectos más allá de `draft`.
8. **Rate limiting tokenizado** (20 req/min por hash, fail-closed, observable sin PII) y **eliminación de assets** scope por token con contención `projects/{projectId}/`.
9. **Compatibilidad**: ciclo `draft→ready→in_progress→review→approved`; publicación independiente; eventos sin proyecto siguen legacy; no backfill.

**Consequences**

- Positive: adquisición calificada, producción manual, enlace reanudable entre dispositivos, audit trail `admin|client|system|legacy`.
- Positive: reutiliza wizard declarativo sin duplicar definiciones; branching y capabilities siguen server-revalidadas.
- Negative: `/request` ya no da acceso inmediato a workspace; requiere conversión manual.
- Negative: dos flujos de case creation (conversión vs directa) con razón operativa.
- Neutral: `client-onboarding` público queda obsoleto; E2E/unit/integration deben reescribirse.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Mantener wizard público creando proyectos | Menos fricción | Sin calificación, spam productivo | Conflicto con private-first |
| Token con expiración automática | Auto-limpieza | Rompe reanudables a largo plazo | Sin expiración, control manual |
| Copiar `message` al brief automáticamente | Menos trabajo cliente | Mezcla referencia comercial con intent creativo | Referencia solo lectura |

**Related**

- ADR-0008: Canonical Event-Info Capture (form_answers canonical, branching, capabilities)
- ADR-0009: Project Brief and Internal Collaboration
- ADR-0010: Continuous Client Onboarding (superseded)
- ADR-0004: Private-First Intake Separated from Events
- Migrations: `20260902154945_private_project_onboarding.sql`
- Specs: `service-request-intake`, `public-event-onboarding`, `event-onboarding`
