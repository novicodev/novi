# Design: Onboarding continuo del cliente

## Technical Approach

Extender el único `WizardShell` con etapas lineales `brief → assets → revisar`, sin modificar el `NavigationGraph` de evento. El servidor recibe un `FormData` final, re-resuelve el intake registrado, valida un `ProjectBriefDefinition` exacto y ejecuta una acción pública estrechamente limitada. Un UUID de proyecto generado server-side permite subir objetos contenidos antes de un RPC relacional; si el RPC falla, la acción ejecuta compensación de Storage.

## Architecture Decisions

| Decisión | Alternativas | Rationale |
|---|---|---|
| Registry TypeScript `brief-v2`; resolver conserva `brief-v1` | Registry DB; unificar con `EventFormDefinition` | Mantiene separación ADR-0008/0009, evita migración/cache y permite lecturas V1 sin backfill. |
| `brief` y `assets` son linear-append | Extender `NavigationGraph`; segundo wizard | Preserva branching/reachability del evento y el contrato de un solo wizard. |
| Upload server-owned con compensación | Upload anónimo directo; bucket staging durable | El bucket sigue privado, no existe prefijo elegible por cliente y no se introduce GC/signed-URL prematuro. |
| RPC `create_client_project` sólo para `service_role` | Reutilizar RPC admin; inserts desde acción | Una transacción única valida referencias y crea todas las filas; el boundary público no expone grants ni credenciales. |

## Interfaces / Contracts

`ProjectBriefDefinitionV2` (`id: brief-v2`, `version: 2`) contiene campos estrictos: `visualPreferences: string[]` (máx. 5, vocabulario cerrado), `palette: string[]` (1–5, hex válido o token cerrado), `typography: string` (vocabulario cerrado), `references: string[]` (máx. 5 URLs https, 500 chars), `desiredElements: string[]` y `avoidElements: string[]` (máx. 10, 120 chars), `freeStyle: string` (máx. 2000). `title` y `summary` permanecen compatibles con V1 y son requeridos. `z.object(...).strict()` y `validateBriefSave(content, definition)` son la frontera; `resolveDefinition(id, version)` falla cerrado. V1 sólo se lee/renderiza y nunca se reescribe.

El draft Zustand añade `briefDefinitionId`, `briefDefinitionVersion`, `briefAnswers` y `stagedAssets: {id, name, size, type, objectUrl}[]`; los binarios viven únicamente en memoria/FormData (Object URLs se revocan al quitar/resetear). `DraftSnapshot` sólo serializa metadatos seguros, con versión de storage. Payload final: `{customer, packageId, templateId, answers, brief:{definitionId,definitionVersion,content}, idempotencyKey, honeypot}` más `files[]` en FormData; `activePath` nunca es autoridad.

## Data Flow

```text
WizardShell → Review (read-only snapshot) → createClientProject(FormData)
    │                    │                         │
    └ Zustand draft ─────┘                 validate + resolve route
                                                   ↓
                                  UUID server → Storage uploads (0..5)
                                                   ↓
                         create_client_project RPC (all rows, transaction)
                                                   ↓
                                      result / cleanup on any failure
```

```text
Browser → Server Action → Event/Brief registries → Storage → PostgreSQL RPC
   │          │                   │                 │             │
   │          └ rate-limit/idempotency/auth ───────┴─ compensating remove
   └ no direct project-assets access (anon denied)
```

La acción valida `CreateClientProjectSchema`, honeypot, idempotencia y rate-limit antes de efectos; re-resuelve `resolveServerOnboardingAnswers` ignorando `activePath`, valida `EventFormAnswersSchema`, requiredness y `InvitationConfigSchema`, y comprueba package/template junction. Acepta máximo 5 archivos, 10 MiB cada uno, MIME existente (JPEG/PNG/WebP/GIF/PDF), nombre ≤255; genera `projects/{serverProjectId}/assets/{uuid}.{ext}` y valida containment. El RPC recibe el UUID/path ya generados, inserta customer→order→project→event (`form_answers` + proyección derivada)→brief (`content`, revisión 0)→assets→`project_activity`; una clave única de idempotencia devuelve el resultado original. Upload, RPC o cleanup fallido devuelve error sin proyecto expuesto. Review nunca persiste. Edición administrativa V2 usa `UPDATE ... WHERE project_id AND revision = expectedRevision`, reportando `CONFLICT` (OCC).

## File Changes

| File | Acción | Descripción |
|---|---|---|
| `src/lib/project-brief/{definition.ts,schemas.ts}` | Modify | V2, schemas strict, resolver y compatibilidad V1. |
| `src/stores/wizardStore.ts`, `src/lib/onboarding/wizard.ts` | Modify | Draft brief/asset metadata y pasos conceptuales. |
| `src/app/request/wizard/{WizardShell,BriefScreen,AssetsScreen,ReviewScreen}.tsx` | Modify/Create | Flujo, previews, límites y review. |
| `src/lib/actions/create-client-project.ts`, `src/lib/validation/project.ts` | Create/Modify | FormData, guards, re-resolución, uploads y RPC mapping. |
| `src/lib/storage/project-assets.ts` | Modify | Validación/count y path server-owned reutilizable. |
| `supabase/migrations/*client_onboarding.sql` | Create | Idempotencia, RPC, grants/RLS y constraints. |

## Migration / Rollout / Rollback

Migración aditiva: tabla `client_onboarding_submissions` con `idempotency_hash UNIQUE`, resultado y `project_id`; RPC `SECURITY INVOKER`, `search_path=public`, grant sólo `service_role`; revocar `anon`, `public` y `authenticated`. Mantener `project_assets` y bucket privado, con políticas admin-only y sin cambios a `events/{eventId}/...`. Activar UI mediante flag; rollback desactiva flag, revoca RPC/policy nueva y elimina sólo la tabla de idempotencia/RPC tras drenar solicitudes; no borra proyectos, briefs ni objetos válidos.

## Testing Strategy

| Capa | Cobertura |
|---|---|
| Unit (`pnpm test`) | V2/V1 resolution, strict limits/vocabularies, wizard back-nav/serialization, FormData mapping, containment, cleanup plan y OCC. |
| Integration | RPC atomicidad/idempotencia/slug, separación `form_answers`–brief, re-branching y validation-before-RPC; RLS/grants para anon/non-admin/admin; Storage MIME, 5×10 MiB, traversal y orphan cleanup. |
| E2E (`pnpm test:e2e`) | `/request` completo, back-navigation, review, zero assets, upload/rejection, retry idempotente y success; regresiones de publicación/rutas. |
| Gates | `pnpm tsc --noEmit`, `pnpm lint`, `pnpm build`; integración con `pnpm test:integration`. |

## Open Questions

None blocking; el staging durable/resumible y brief branching quedan fuera de alcance.
