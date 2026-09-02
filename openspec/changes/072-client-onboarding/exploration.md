# Exploration: 072-client-onboarding — Event intake → Design brief → Assets → Review → Project

## Current State

### Wizard público `/request` (answers-only)
- **Shell**: `WizardShell.tsx` es el único conector de store (zustand `wizardStore`). Pantallas presentacionales: `TypeScreen` → `SectionScreen` × N → `ReviewScreen` → `SuccessView`. Navegación conceptual sin numeración (`WIZARD_STEPS`: Tipo → Tu evento → Información → Revisar).
- **Store**: `wizardStore.ts` guarda draft efímero (`eventType`, `customer`, `packageId`, `templateId`, `answers`, `route`, `visitedNodeIds`, `discardedFieldIds`). `answers` es `AnswersTree = Record<string,string|boolean>` mergeado por sección; back-nav no pierde datos (R3). `setRoute` sanitiza con `sanitizeReachableAnswers` + `clearAbandonedAnswers`.
- **Registry**: `EventFormDefinition` = base (grupos A+B) + deltas por tipo (`boda` único delta registrado). `mergeFormDefinitions` hace append/override por id. `dropSupersededFields` oculta `celebrant` cuando `coupleNames` lo reemplaza. `filterFormDefinition` filtra por `packages.capabilities` (D4). `wizardDefinition()` = supersede → capability filter.
- **Branching**: `NavigationGraph` versionado (nodos, edges con `when` predicates `equals|in|all|any`, priority). Solo `boda` tiene grafo (`event-start → large-party|intimate-party → content → review`, rama por `guestCount`). Evaluador puro `evaluateRoute()`; fallback linear si grafo inválido. Server re-resuelve con `resolveServerOnboardingAnswers({definition, answers, definitionVersion})` y rechaza `unreachable` answers y mismatches de versión (D7/D8).
- **Validación**: Esquema permisivo `EventFormAnswersSchema` (todas keys opcionales, strict cuando presente). Requiredness = UX por sección (`validateSection`/`validateWizardTree` con `requiredFieldSchema`) — campos ocultos por capability/branch nunca bloquean. Submit re-ejecuta `validateWizardTree(eventType, capabilities, answers)` + `EventFormAnswersSchema` antes de persistir (R5).
- **Submission**: `createProjectDraft(input)` en `src/lib/actions/events.ts` — guards (honeypot, idempotencyKey, rate-limit, `assertLocalNoviStack`), canonicaliza respuestas (`dropSupersededAnswers`), valida required (capabilities=[]), re-resuelve ruta server-side, transforma puro `answersToEventColumns` + `answersToInvitationConfig(defaultConfig)`, valida `InvitationConfigSchema`, llama RPC `create_project_draft` v2 (`SECURITY INVOKER`, `service_role` only, transacción customer→order→project→event, retry slug 23505). `p_form_answers` persiste verbatim; no hay brief.

### Project brief existente (admin-only)
- **Tabla**: `project_briefs(project_id PK/FK, definition_id, definition_version, revision, title, summary, content jsonb '{}', timestamps)`. Un row por proyecto (ADR 0009). `revision` = OCC.
- **Definition**: `ProjectBriefDefinitionV1` id `brief-v1` v1 — solo 2 campos typed (`title` string 200, `summary` text 2000). `BriefFieldType = string|text|json|date`. Validación `validateBriefContent` (unknown field, tipo, maxLength) + `validateBriefSave` (required = title+summary). Helpers OCC `isRevisionConflict`. Zod `ProjectBriefContentSchema` y `BriefUpdateSchema` (title/summary/content/expectedRevision).
- **Actions**: `createProjectBrief`, `updateProjectBrief` (atomic conditional `WHERE revision = current`, verifica 1 row afectada), `createProjectWithBrief` (RPC `create_project_with_brief` atómico Project+Event+Brief+Activity). Todo admin-gated (`requireAdminGate` → `app_metadata.role='admin'`), fail-closed. `project_briefs` RLS admin-only. El spec `project-brief` exige flujo de creación "event intake → brief → review" y persistencia separada — hoy ese flujo aún no existe en el wizard público.
- **Gap**: El issue pide *ProjectBriefDefinition declarativo completo* (preferencias visuales, paleta, tipografía, referencias, elementos deseados/evitar, estilo libre) sin romper `EventFormDefinition`. V1 es placeholder; no hay campos de diseño.

### Collaboration / assets (admin-only)
- **Tablas**: `project_assets(project_id, storage_path, filename, mime_type, byte_size)`, `project_tasks`, `project_activity` append-only, `project_invitation_implementations`.
- **Storage**: Bucket `project-assets` privado. Helpers `projectAssetPath(projectId, uuid, ext) = {projectId}/assets/{uuid}.{ext}`, contención bajo `projects/{id}/`. Acción `uploadProjectAsset(formData)` valida MIME/size (`image/jpeg|png|webp|gif`, `application/pdf`, 10 MB), verifica contención vía `validateAssetPath`, sube, inserta metadata (rollback objeto si falla). Todo admin-gated + RLS. Paths de invitación `events/{eventId}/...` intactos.
- **Gap**: Issue pide upload de assets *por el cliente* en el mismo wizard con estados opcional/pendiente. Hoy no hay surface pública, política RLS anon = 0 rows, ni concepto de estado de assets en wizard.

### Estado archivado y health
- `novi-project-brief-collaboration` archivado 2026-09-01 (4 PRs #67-70). Gates verdes: 860 unit + 121 integración + 25 e2e + build. Constraint `projects.status` sin `published` (NOT VALID), `published_invitations` event-owned, RPC `mutate_project_task`, ADR 0009.

## Affected Areas
- `src/lib/project-brief/definition.ts` — Ampliar `ProjectBriefDefinitionV1` → `V2` (o nueva definición completa) con campos visuales/estilo; nuevo schema Zod `ProjectBriefContentSchemaV2`, helpers de validación version-aware.
- `src/lib/project-brief/schemas.ts` — Nuevos schemas Zod para contenido completo de brief (paleta, tipografía, referencias, deseados/evitar, estilo libre).
- `src/lib/onboarding/registry.ts` + `types.ts` — Inalterado (NO renombrar/generalizar `EventFormDefinition`). Solo referencia para garantizar separación.
- `src/stores/wizardStore.ts` — Ampliar draft para `briefAnswers`/`briefDefinitionId`/`assets` staging, o nuevo `briefStore`/`onboardingStore`; manejar merge/back-nav para brief; persistencia localStorage versionada.
- `src/app/request/wizard/WizardShell.tsx` — Orquestar nuevos pasos `brief` + `assets` dentro del mismo wizard (sin segundo wizard). Extender `routeSteps`/`conceptualCurrent`/milestones; decidir si grafo branching controla también brief/assets o es linear-append.
- `src/app/request/wizard/SectionScreen.tsx` + nuevo `BriefScreen.tsx`/`AssetsScreen.tsx` — UI del brief declarativo; upload cliente.
- `src/app/request/wizard/ReviewScreen.tsx` — Ampliar review para mostrar evento + brief + assets (snapshot derivado) antes de crear proyecto.
- `src/lib/actions/events.ts` + nuevo `src/lib/actions/create-client-project.ts` — Nuevo path de creación cliente: re-resolución server-side del branching + validación de brief (definition_id/version fail-closed) + validación/contención de assets + transacción atómica. Compatibilidad con `create_project_draft` vs nuevo RPC `create_client_project_draft` o extensión v3.
- `supabase/migrations/*` — Migración para definition store (si brief defs persisten en DB) o registry code-only; posible columna `project_assets.uploaded_by` o staging; extensión RPC.
- `src/lib/storage/project-assets.ts` + `src/lib/actions/project-assets.ts` — Abrir path público-contained `projects/{id}/` con política RLS cliente-allow (pre-creación staging o post-creación), rate-limit, validación existente reutilizada.
- `src/lib/validation/project.ts` + `src/lib/onboarding/answersSchema.ts` — Schemas de intake ampliados para brief answers; orquestación `buildClientProjectRpcParams`.
- `openspec/specs/project-brief`, `project-workspace`, `project-collaboration`, `public-event-onboarding`, `event-onboarding` — Deltas de spec.
- Tests: `src/lib/project-brief/definition.test.ts`, wizard unit, integration RLS/storage, e2e `create-project-draft.spec.ts`.

## Approaches

### 1. ProjectBriefDefinition completo versionado (V2) + wizard linear-append (brief → assets → review)
Descripción: Extender `ProjectBriefDefinition` a catálogo completo en código (registry TS, patrón idéntico a `EventFormDefinition` pero sin heredar su vocabulario). `brief-v2` con campos: `visualPreferences` (select multi), `palette` (array hex/text), `typography` (select), `references` (urls), `desiredElements`/`avoidElements` (text arrays), `freeStyle` (textarea). `BriefFieldType` ya soporta `string|text|json`; añadir `select`/`multiSelect` si se quiere control vocab, o usar `json` bounded. Wizard shell mantiene branching existente para intake y hace *append linear* de dos secciones fijas `brief` y `assets` antes de `revisar` (sin tocar `NavigationGraph`). Upload cliente hace staging en `localStorage` + validación cliente, y en submit server sube a `project-assets` con contención `projects/{newProjectId}/` dentro de la transacción (RPC crea proyecto primero, luego inserts de assets). Review deriva snapshot de `answers` + `briefContent` + `stagedAssets` (solo lectura).
- Pros: Minimal coupling con branching (no mezcla D7 con brief); no toca `EventFormDefinition`; retrocompatible (V1 sigue resoluble, V2 solo para nuevo flujo); review simple; reutiliza validación existente de assets.
- Cons: Brief/assets no participan de branching (si en futuro brief debe ramificar, hay que refactorizar); staging en cliente requiere manejo de revocación de object URLs y límite de memoria; transacción con N uploads puede alargar RPC.
- Effort: Medium

### 2. ProjectBriefDefinition como registro DB + wizard graph-unificado (branching controla brief/assets)
Descripción: Persistir `project_brief_definitions(id, version, schema jsonb)` en DB y resolver server-side por `definition_id/version` (como `templates.definition_ref`). Unificar el grafo: extender `NavigationGraph` para nodos `brief-*` y `assets`, con predicates sobre answers de intake (p.ej. `type=boda` muestra campos de brief nupcial). Un solo `evaluateRoute` resuelve todo el flujo continuo. Upload cliente va directo a bucket staging `staging/{draftId}/` con política temporal (signed URL), luego RPC mueve a `projects/{projectId}/` (copy+delete).
- Pros: Brief/assets branchables desde el día 1; definición editable sin deploy; staging DB permite reanudar wizard; policies de staging más explícitas.
- Cons: Mezcla dominios (evento vs brief) en un solo grafo — viola separación ADR 0009 ("no mezclar canonical homes"); DB registry añade migración + lectura en cada validación + cache invalidation; staging bucket añade complejidad (GC, RLS temporal, signed URLs); high coupling.
- Effort: High

### 3. Client upload directo + brief en form_answers (atajo "todo en answers")
Descripción: Reutilizar `form_answers` para guardar también claves de brief (`brief_*`) y referencias de assets (paths). Sin nueva definición; brief = campos libres en `answersSchema`. Assets suben directo a `project-assets` usando `anon` con política abierta `projects/*`.
- Pros: Menor código; un solo blob; no nueva tabla lógica.
- Cons: Rompe ADR 0008/0009 (brief deja de ser canonical home separado, se acopla a `form_answers`/`invitation_config`); pierde validación tipada y versionado; RLS abierto es regresión de seguridad; queries de brief imposibles; inválida `project_briefs` como fuente; no cumple criterio "brief queda en project_briefs (no en form_answers)".
- Effort: Low — Pero **descartable** por incumplir spec y ADR.

## Recommendation

**Adoptar Enfoque 1 (V2 versionado + linear-append) con staging local y RPC atómico extendido.**

Razonamiento:
- Respeta el invariante crítico: `EventFormDefinition` y `ProjectBriefDefinition` son registros separados; V2 no renombra ni generaliza `EventFormDefinition`. V1 permanece resoluble (fail-closed para escrituras con definition antigua), `revision` sigue como OCC.
- Mantiene el contrato de branching existente intacto: el grafo de evento se re-resuelve server-side exactamente como hoy (`resolveServerOnboardingAnswers` + `dropSupersededAnswers`), sin contaminarlo con nodos de brief. El linear-append de `brief → assets → review` es aditivo y retrocompatible; un futuro que requiera brief ramificable puede modelar un segundo grafo `BriefGraph` sin tocar el de evento.
- Cumple criterios del issue sin segundo wizard: un único `WizardShell` con `routeSteps = [...eventRoute, "brief", "assets", "revisar"]`, milestones conceptuales extendidos (`Evento → Brief → Assets → Revisar`), back-nav sin pérdida (answers y briefAnswers mergeados), review final con snapshots derivados.
- Assets: reutiliza `project-assets` bucket + `validateAssetPath` + MIME/size guards; contención `projects/{projectId}/` garantizada dentro de transacción (objeto se crea tras `projects` insert; rollback borra objeto si metadata falla — patrón ya existente). Estado `opcional/pendiente` se modela como `brief.assetsState: 'pending'|'complete'` en `project_briefs.content` o como ausencia de rows en `project_assets` (vacío = opcional).
- Es el slice más testeable bajo TDD estricto: unit (definición/validación), integración (RPC atómico + RLS + storage), e2e (wizard continuo).

Pasos de propuesta derivados: crear `docs/adr/0010-onboarding-cliente-continuo.md`, deltas en 5 specs, diseño con diagrama de secuencia (createClientProject), tasks bajo 400 líneas por slice (1: definition V2, 2: wizard brief+assets, 3: review+RPC atómico, 4: tests/e2e/build).

## Risks
- Transacción con uploads bloquea UX si N archivos grandes — mitigar con límite de assets (max 5, 10 MB) y upload secuencial con feedback, o pasar a staging async en follow-up.
- V2 con campos `json` sin vocab cerrado puede derivar en contenido heterogéneo — acotar con zod strict + maxLengths + `maxItems` y lista cerrada para `palette`/`typography`.
- RLS para upload cliente pre-creación: si se exige `project_id` existente, el cliente no puede subir antes de crear proyecto — resolver con staging en memoria (FormData en submit) o bucket `staging/{idempotencyKey}/` con policy corta; evita abrir `project-assets` a anon sin scope.
- Régimen de navegación: extender `routeSteps` fuera del grafo puede confundir `reachableFieldIds` — mantener `reachableFieldIds` solo para evento y tratar brief como `visibleFieldIds` separado.
- Legacy `project_briefs` sin V2: admin workspace debe degradar a empty-brief state (spec ya lo exige), no backfill.

## Ready for Proposal

Yes — Información suficiente para `sdd-propose`. El change folder `072-client-onboarding` está creado. Siguiente fase: `sdd-propose` con ADR 0010, scope In/Out, approach linear-append, y riesgos de RLS/storage. Si el orquestador requiere slug distinto por colisión en `openspec/changes`, renombrar carpeta y re-apuntar `topic_key`.
