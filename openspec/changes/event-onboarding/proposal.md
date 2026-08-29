# Proposal: event-onboarding — sistema canónico declarativo de captura de información de evento

## Intent

"Establecer un sistema canónico, declarativo y guiado para recopilar la información de un evento, compartido progresivamente por los distintos canales de venta y desacoplado del editor visual de la invitación." (objetivo del usuario, textual).

Hoy `/request` tiene dos capturas (`ProjectForm` self-serve + `RequestForm` asesoría): sin definición declarativa, sin adaptación por tipo de evento ni por capacidades del paquete, sin respuestas brutas persistidas, y sin que Novi pueda completar/corregir un project event. Este change instaura UN sistema de captura guiado → project draft → revisión/corrección Novi → published.

## Scope

### In (primer SDD — 3 slices confirmados por el usuario)

- **Slice 1 — Fundación del modelo**: tipos `EventFormDefinition` + registro central (base + delta `boda`) + `getEventFormDefinition` + `filterFormDefinition(def, capabilities)` + `packages.capabilities jsonb` (IDs + seed) + migración `events.form_answers jsonb DEFAULT '{}'` (privado) + transforms puras `answersToEventColumns`/`answersToInvitationConfig` + RPC v2 (`p_form_answers`) + `createProjectDraft` v2 (`EventFormAnswersSchema`, guards intactos) + fix `events.template` del RPC + backward-compat + tests.
- **Slice 2 — Wizard público**: shell multi-step (store zustand + RHF por step + `safeParse` manual — **sin deps nuevas**) + pantalla visual de tipo de evento (cards: Boda/Cumpleaños/XV/Bautizo/Otro) + Paso 1 "Tu evento" (grupo A) + Paso 2 "Información" (grupo B) + Paso 4 "Revisar" (resumen + paquete + crear proyecto). Reemplaza los campos de evento del `ProjectForm`; e2e actualizado in-slice.
- **Slice 3 — Corrección operativa admin (mínimo)**: ver `form_answers`, editar/corregir info relevante, sync claro con `invitation_config`, actualización coherente del proyecto desde admin + e2e. Criterio de **completitud** del onboarding (no "rehacer el admin").
- **Granularidad**: secciones con varios campos por paso — "una intención por pantalla; varias respuestas relacionadas cuando reducen fricción". Única excepción: tipo de evento como pantalla visual.
- **Grupos de datos A (esenciales) + B (contenido)** en steps 1–2.

### Out

- **Slice 4 — Assets y personalización visual (DIFERIDO)**: grupos C+D (upload anónimo con signed URLs, fotos, música, visuales) — requiere storage anónimo + aditivos de `InvitationConfig` + consumidores `InviteBlock`/`DetailsCards`.
- **RequestForm**: congelado — sigue lead/asesoría (`service_requests`); NO se depreca ni evoluciona como segundo onboarding.
- **"Rebuild del admin"** (solo corrección mínima de Slice 3) · **features del editor** (el form escribe ANSWERS, nunca config) · **tipos de evento nuevos** (baby shower…: requieren schema + RPC + CHECKs).

## Capabilities

> Contrato con sdd-spec.

### New (specs nuevas)
- `event-onboarding`: sistema canónico de captura — `EventFormDefinition` (tipos, registro base + delta `boda`), `getEventFormDefinition`, `filterFormDefinition` vs `packages.capabilities`, `EventFormAnswersSchema`, persistencia `events.form_answers`, transforms puras, RPC v2 + `createProjectDraft` v2, backward-compat.
- `public-event-onboarding`: wizard guiado multi-step (cards de tipo, secciones, revisar + crear proyecto) con contrato de labels/testids e2e; sustituye los campos de evento del `ProjectForm`.

### Modified (delta specs)
- `event-management`: + `events.form_answers` (privada, RLS no-fuga, backward-compat) · RPC v2 · `events.template` correcto para project events.
- `commercial-hierarchy`: RPC `create_project_draft` v2 (`p_form_answers` + `p_invitation_config`); transacción y grants intactos.
- `package-catalog`: + `packages.capabilities jsonb` (IDs estructurados) + seed; `features` sigue copy display.
- `invitation-editor`: Slice 3 — revisión/corrección admin de project events (lee `invitation_config` + `form_answers`; template por join; sync answers→config).

## Approach

**Enfoque A (registro central por tipo + matriz de capacidades) + P1 (`events.form_answers`) + W1 (zustand + RHF por-step, sin deps nuevas)** — recomendación de explore confirmada por el usuario.

Pipeline: `Event Type → getEventFormDefinition(eventType)` → `capabilities(packageId)` → `filterFormDefinition` → secciones visibles → wizard (RHF por step + store zustand; honeypot + idempotencyKey en raíz) → submit árbol de answers → `createProjectDraft` v2 (validar `EventFormAnswersSchema`; guards intactos) → transform pura server-side → `events` cols + `invitation_config` (merge sobre `template.defaultConfig`, semántica `updateSection`) → `InvitationConfigSchema.safeParse` (strict boundary) → RPC v2 → transacción customer→order→project→event.

Reusa patrones probados: `templateRegistry`, `buildEditorModel`, `CONTROL_BEHAVIOR`/`options`/`resolveSelectOptions`, `editorStore`, ADR-0006. La selección de paquete/template alimenta capabilities (requiere el paquete antes de renderizar campos); ubicación exacta = decisión de design (ejemplo del usuario: paquete confirmado en Revisar). Componentes shadcn (`Field/FieldGroup/Select/ToggleGroup`) dentro del stack aprobado.

## Decisiones clave

| # | Decisión | Rationale |
|---|---|---|
| 1 | **Enfoque A** (registro central + deltas + filter) sobre B/C/D | Pipeline exacta del usuario sin JSX condicional; form template-agnostic; reusa registry + editorModel |
| 2 | **P1 `events.form_answers jsonb`** (privado) sobre P2/P3 | "Project data" para review admin; no conflaciona "qué quieres" con "cómo se ve"; evoluciona sin ALTERs |
| 3 | **W1 zustand + RHF por-step, safeParse manual** | Patrón del repo funciona; cero dependencias nuevas (stack_constraints) |
| 4 | **RequestForm congelado** (lead/asesoría) | Back-compat; dos funnels con distinción conceptual |
| 5 | **Slice 3 admin IN (corrección mínima)** | No lanzar un flujo público que Novi no pueda corregir (completitud) |
| 6 | **Secciones multi-campo por paso** (no Typeform) | Optimizar carga cognitiva; excepción: tipo de evento en cards |
| 7 | **Slice 4 diferido** (assets/visuales) | Upload anónimo sin policy (riesgo alto) + aditivos config + presupuesto 400 L |

## Review Workload Forecast

3 slices → **3 PRs chained (stacked-to-main), cada uno <400 L** (ask-always): Slice 1 fundación (PR grande, ~350 L) · Slice 2 wizard + e2e (~350 L) · Slice 3 admin (~250 L). Slice 4 no entra en este SDD.

## Affected Areas

| Área | Impacto | Descripción |
|---|---|---|
| `src/lib/onboarding/` (nuevo) | New | tipos `EventFormDefinition`, registro base+`boda`, `getEventFormDefinition`, `filterFormDefinition`, transforms, `EventFormAnswersSchema` |
| `src/lib/validation/project.ts` | Mod | `CreateProjectDraftSchema` v2 (answers en lugar de campos de evento) |
| `src/lib/actions/events.ts` | Mod | `createProjectDraft` v2: validar answers, transform server-side, RPC v2; guards intactos |
| `supabase/migrations/*` | New | `events.form_answers`, `packages.capabilities` + seed, RPC v2 + re-grants |
| `src/app/request/` | Mod/New | wizard multi-step; `RequestForm` intacto |
| `src/stores/` (wizard) | New | store zustand de draft answers (patrón `editorStore`) |
| `src/app/(admin)/admin/events/*` + `src/lib/editor/` | Mod | Slice 3: ver `form_answers`, corregir, sync `invitation_config`, template por join |
| `e2e/create-project-draft.spec.ts` + tests | Mod | anchors in-slice; tests unit/integración nuevos + actualizados |

## Risks

| Riesgo | Prob. | Mitigación |
|---|---|---|
| RPC v2 + migración + suite de integración | Med | Param aditivo; revoke/grant re-verificados; suite in-slice |
| Slice 3 toca editor/resolución de template | Med | Scope mínimo (ver/editar/sync); template por join; e2e del flujo |
| Anchors e2e del flujo público rotos | Alta | Update in-slice (convención repo) |
| Backward-compat: drafts sin `form_answers` | Med | Degradar con gracia; blob default `'{}'`, sin migración de datos |
| RLS de `form_answers` (nunca anon-readable) | Baja | Sin grant a anon (CHAR-002) + test de no-fuga |
| Presupuesto review 400 L | Alta | 3 PRs chained; forecast en tasks con guard lines |
| Fingerprint de rate-limit sin email | Baja | Capturar email en step 1 (`fingerprintSource`) |
| TDD estricto | — | Fundación 100% pura → RED-GREEN hermético; wizard thin |

## Rollback Plan

Cambios aditivos (columnas `form_answers`/`capabilities`, RPC v2) → revert por commit/PR: revert acción v2 + wizard (restaura `ProjectForm`); revert migraciones (DROP columnas si aplican, restaurar RPC v1); sin migración de datos (blob default `'{}'`). Slice 3 revertible independiente. Sin bump de `config_version`; `InvitationConfigSchema` solo aditivos (ADR-0006).

## Documentation Impact

### Architecture Docs
- [x] Update: `docs/adr/` — nuevo ADR (o amend ADR-0007): sistema canónico de captura (form_answers, registry declarativo, form ≠ editor) + roles de los 4 blobs de `events`. Decisión final en doc-review.

### ADR
- [x] Create ADR: "Sistema canónico de captura de información de evento" — convención de largo plazo, difícil de revertir conceptualmente.

### Feature Documentation
- [x] Update: `features/invitations/README.md` — flujo de captura pública (wizard), corrección admin, `form_answers`.

### Other Documentation
- [x] None

## Dependencies

- Stack aprobado — sin tecnologías nuevas (zustand/RHF/zod presentes; `@hookform/resolvers` NO). Componentes shadcn dentro de shadcn/ui.
- Baseline: main `d20f0df`. `astro-pattern-system` mergeado pero pendiente de archivar.
- Migraciones Supabase en orden; RPC re-grants verificados en integración.

## Success Criteria

- [ ] Slice 1: registro base+`boda`, `getEventFormDefinition`, `filterFormDefinition`, transforms, migraciones, RPC v2 y `createProjectDraft` v2 con tests verdes; no-fuga RLS de `form_answers`; `events.template` correcto en projects.
- [ ] Slice 2: wizard (cards tipo + Tu evento + Información + Revisar) crea el project draft completo; e2e in-slice verde; `RequestForm` intacto.
- [ ] Slice 3: admin ve/corrige `form_answers` con sync a `invitation_config`; e2e del flujo de corrección verde.
- [ ] Gates: `pnpm test` + `test:integration` + `test:e2e` + lint + `tsc --noEmit` + build; `package.json` sin deps nuevas.

## Siguiente fase

`sdd-doc-review` (ADR + feature docs) → `sdd-spec` (2 specs nuevas + 4 deltas del Capabilities contract).