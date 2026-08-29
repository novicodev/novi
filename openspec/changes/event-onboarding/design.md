# Design: event-onboarding — Sistema canónico declarativo de captura de información de evento

## Technical Approach

Registro central declarativo `EventFormDefinition` (base + delta por tipo) + filtro por `packages.capabilities` → wizard multi-step (zustand + RHF por sección, `safeParse` manual, sin deps nuevas) → `createProjectDraft` v2 valida `EventFormAnswersSchema`, corre transforms puras server-side (`answersToEventColumns` + `answersToInvitationConfig`) → RPC v2 (`p_form_answers` + `p_invitation_config`, SECURITY INVOKER) persiste `customer→order→project→event` atómico. `events.form_answers` es la respuesta CANONICAL (privada, nunca anon-readable); `invitation_config` es proyección DERIVADA — único writer: la transform (ADR-0008). Slice 3: corrección admin input-side con sync unidireccional `form_answers → transform → invitation_config`. 3 PRs chained (<400 L c/u): fundación → wizard público → corrección admin.

## Architecture Decisions

### D1 · Composición del registro (Enfoque A)

| Opción | Tradeoff | Decisión |
|---|---|---|
| **Base compartida + `eventTypeDeltas` + `getEventFormDefinition(eventType)` merge puro** | Un source of truth; form template-agnostic; reusa `templateRegistry`/`buildEditorModel`; test hermético | **Elegida** |
| B: definitions por template | Consistente con editor pero conflaciona form con plantilla (viola decisión 4) | Rechazada |
| C: gates en JSX | Duplicación + JSX condicional gigante | Rechazada |

`EventType = "boda"|"xv"|"cumpleanos"|"otro"` (reusa enum del schema). Cards del type screen: Boda/Cumpleaños/XV/Bautizo/Otro — la card **Bautizo es alias visual de `otro`** (el enum de DB no la incluye; base definition). Desconocidos → base (tipos nuevos requieren schema+RPC+CHECK, fuera de scope).

### D2 · Mapeo pantalla → sección

| Pantalla | Contenido | Fuente |
|---|---|---|
| Tipo de evento | 5 cards (única single-choice) | Shell (no es sección del definition) |
| **Tu evento** | Contacto (nombre/email/phone — bloque fijo comercial) + sección `event` (grupo A) | Definition + bloque fijo |
| **Información** | Sección `content` (grupo B) | Definition filtrada |
| **Revisar** | Resumen + paquete/plantilla + "Crear proyecto" | Shell + junction |

Email en "Tu evento" (temprano) → `fingerprintSource` no degrada a `key:{hash}` (gap explore #7). Navegación conceptual, sin "Paso N" visible (ADR-0008). C/D ausentes (Slice 4).

### D3 · Paquete/plantilla en "Revisar" — cómo filtra el wizard antes

El wizard fetch `packages(id,name,price,capabilities)` al mount (anon catalog read). **Selección por defecto = primer paquete (más barato)** → "Tu evento"/"Información" renderizan con sus capabilities desde el inicio. En "Revisar" el cliente confirma/cambia paquete (testid `package-select`) y plantilla (testid `template-select`, limitada por `package_templates` — patrón ProjectForm actual). Cambiar paquete en Revisar re-deriva el filtro para el resumen; los campos re-habilitados quedan **opcionales** (ver D6) → nunca bloquean. La validación final re-corre con el paquete ACTUAL.

### D4 · Vocabulario de capabilities + seed

`CAPABILITY_IDS = ["rsvp","hosts","dress_code","gifts","photos","music","logo"]` (`as const`; photos/music/logo reservados para Slice 4, ya gateables). IDs fuera del vocabulario → ignorados determinísticamente (package-catalog delta). Gates de grupos A+B:

| Field id | Screen | Capability |
|---|---|---|
| `hosts` (anfitriones) | Información | `hosts` |
| `dressCode` | Información | `dress_code` |
| `gifts` (regalos) | Información | `gifts` |
| `rsvp` (contacto/RSVP) | Información | `rsvp` |

Seed idempotente: Básico `["rsvp"]` · Premium `["rsvp","hosts","dress_code","gifts"]`. `features` sigue copy display, jamás gate. Todos los paquetes comparten el MISMO definition.

### D5 · Ownership por campo (ADR-0008) — reconcilia "answers raw" vs "un solo hogar"

La transform recibe el árbol completo del wizard; distribuye: esenciales → columnas A (ganan para operacional/indexable), flexibles → `form_answers` (B), proyección → C. `form_answers` persiste el árbol **verbatim normalizado** (incluye lo que el cliente tipeó en fecha/hora/lugar — registro de auditoría/review, autorizado explícitamente por el brief); **A gana**: ningún reader usa B para esenciales; B nunca es fuente. Sin duplicado sin winner.

| Campo | A `events` col | B `form_answers` | C `invitation_config` proyección |
|---|---|---|---|
| `type` | `type` ✅ WIN | echo verbatim | `event.type` |
| `celebrant` | `celebrant` ✅ WIN | echo verbatim | `event.protagonists` |
| `date` | `date` ✅ WIN | echo verbatim | `event.date` |
| `time` | `time` ✅ WIN | echo verbatim | `event.time` |
| `location` | `location` ✅ WIN | echo verbatim | `event.location` |
| `address` | — | ✅ canonical | `location.address` |
| `guestCount` | — | ✅ canonical | — |
| `additionalInfo` | — | ✅ canonical | `event.description` |
| `coupleNames` (delta boda) | — | ✅ canonical | `event.protagonists` |
| `ceremonyInfo` (delta boda) | — | ✅ canonical | `event.description` |
| `hosts` | — | ✅ canonical | — (Slice 4: `intro.hosts`) |
| `message` | — | ✅ canonical | `intro.story` |
| `welcome` | — | ✅ canonical | `hero.subtitle` |
| `celebrationInfo` | — | ✅ canonical | `event.description` |
| `dressCode` | — | ✅ canonical | — (Slice 4: `intro.dressCode`) |
| `gifts` | — | ✅ canonical | — (Slice 4: `details[]`) |
| `rsvp` | — | ✅ canonical | `rsvp.{enabled,whatsappNumber}` |

**Sin cambios a `InvitationConfigSchema`** en este change: la transform proyecta SOLO a homes existentes hoy (ADR-0006; hosts/dressCode/gifts esperan Slice 4). `hero.title`/`countdown`/`theme`/`gallery` quedan del `defaultConfig` del template (el wizard no los pide).

### D6 · `EventFormAnswersSchema` — forma permisiva + required por UX

Schema derivado del registro (`buildAnswersSchema(def)`, puro): **todo key opcional** (`.optional()`, strict cuando presente: trim, maxLength, no-markup, `guestCount` `/^\d{1,5}$/`). Los `required` son UX por-sección (cliente, `safeParse` manual al avanzar); el servidor valida forma — un campo oculto por capabilities **nunca** aparece en el árbol ni bloquea (specs). La validación final re-corre (per-section sobre el árbol almacenado + `EventFormAnswersSchema` server-side) antes del RPC; el publish-gate (`event.date`+`hero.title`) se mantiene en `publishableSchema` a la hora de publicar, no al crear draft.

### D7 · `createProjectDraft` v2 + RPC v2 — backward-compat transicional

| Decisión | Detalle |
|---|---|
| Input v2 | Unión discriminada: `answers` (canónico) XOR legacy `event`+`invitationConfig` (Slice-1 only) |
| Rama legacy | Comportamiento v1 byte-idéntico (hydrate+params) + `p_form_answers = legacyToAnswers(event)` (puro) — ProjectForm sigue vivo hasta Slice 2 |
| Slice 2 | Elimina la rama legacy + ProjectForm en el MISMO PR (revertible junto) |
| RPC v2 | `+ p_form_answers jsonb DEFAULT '{}'` (aditivo al final); **`drop function` firma vieja** (overload) + create + revoke anon/public + grant service_role/authenticated re-verificados; `events.template = definition_ref` (fix template — event-management delta); insert `form_answers`; transacción/retry 23505 intactos; prosecdef=f |

Pipeline acción: schema → guards (honeypot, idempotency, rate-limit, `assertLocalNoviStack`) → template `definition_ref` validado → `answersToEventColumns` → `answersToInvitationConfig(answers, templateDefaultConfig)` → `InvitationConfigSchema.safeParse` (strict boundary) → RPC v2.

### D8 · Slice 3 — corrección admin mínima (input-side)

`edit/page.tsx` ramifica: si `event.project_id` → **`ProjectEventCorrection`** (nuevo) ; si no → editor existente intacto. La superficie: (1) vista read-only de `form_answers` (empty-state si `'{}'` — drafts pre-onboarding degradan); (2) campos editables: esenciales estructurados (celebrant/date/time/location) + answers B (guestCount, message… generados del registro vía renderer `AnswerField` compartido con el wizard, shadcn Field/FieldGroup); (3) botón "Guardar corrección" → Server Action `correctProjectEventAnswers(eventId, answers)` (admin-gated) → valida `EventFormAnswersSchema` → corre las MISMAS transforms → UPDATE atómico `{form_answers, celebrant, date, time, location, invitation_config}`. `invitation_config` **jamás** editable (transform-only writer; no segundo editor). Template: `events.template` (ya correcto por RPC v2) + fallback join `projects.template_id → templates.definition_ref` para filas pre-fix. Publicación de project events (publishEvent lee `draft_config`) = follow-up, fuera de scope.

## Sequence Diagrams

```mermaid
sequenceDiagram
    participant U as Visitante /request
    participant W as WizardShell (zustand+RHF)
    participant A as createProjectDraft v2 (action)
    participant T as transforms puras
    participant R as RPC create_project_draft v2
    participant D as Supabase (service_role)
    U->>W: Card tipo → boda
    W->>A: getEventFormDefinition("boda") (base+delta)
    W->>W: packages fetch (capabilities) → filtro visible
    U->>W: Tu evento + Información (safeParse por sección)
    U->>W: Revisar → paquete/plantilla → "Crear proyecto"
    W->>A: {customer, packageId, templateId, answers, honeypot, idempotencyKey}
    A->>A: EventFormAnswersSchema + guards (rate-limit, guard)
    A->>T: answersToEventColumns + answersToInvitationConfig(defaultConfig)
    T->>A: cols + config (InvitationConfigSchema strict)
    A->>R: rpc(p_…, p_form_answers, p_invitation_config)
    R->>D: INSERT customer→order→project→event (transacción, retry 23505)
    D-->>R: {project_id, event_id, slug}
    R-->>A: ok
    A-->>W: {projectId, slug, secureDraftLink}
    W-->>U: draft-success + /{slug} (404 draft)
```

```mermaid
sequenceDiagram
    participant Admin
    participant P as edit/page.tsx (RSC)
    participant C as ProjectEventCorrection
    participant SA as correctProjectEventAnswers
    participant T as transforms puras
    participant D as events (admin client)
    Admin->>P: GET /admin/events/:id/edit (project event)
    P->>P: gate getAuthorizedClient → rama project_id
    P-->>Admin: form_answers raw + estructurados + config derivada
    Admin->>C: corrige guestCount → Guardar corrección
    C->>SA: {answers}
    SA->>SA: EventFormAnswersSchema + template (events.template/join)
    SA->>T: answersToEventColumns + answersToInvitationConfig
    SA->>D: UPDATE form_answers+cols+invitation_config (atómico)
    D-->>SA: ok
    SA-->>C: resumen re-derivado (invitation_config jamás hand-editada)
```

## File Changes

| File | Action | Descripción |
|---|---|---|
| `src/lib/onboarding/types.ts` | Create | `EventType`, `FormControlType` (text/textarea/date/time/select/toggle), `FormField{id,label,control,options?,required?,placeholder?,help?,maxLength?,capability?,mapsTo?}`, `FormSection`, `EventFormDefinition`, `AnswersTree`, `CAPABILITY_IDS` |
| `src/lib/onboarding/registry.ts` | Create | `baseEventFormDefinition` (sections `event`+`content`) + `eventTypeDeltas.boda` (coupleNames, ceremonyInfo) + `getEventFormDefinition` merge puro |
| `src/lib/onboarding/filter.ts` | Create | `filterFormDefinition(def, capabilities)` puro (gated presente→visible, ausente→oculto, ungated→visible; IDs desconocidos ignorados) |
| `src/lib/onboarding/transforms.ts` | Create | `answersToEventColumns`, `answersToInvitationConfig(answers, defaultConfig)` (semántica `updateSection`), `normalizeAnswers`, `legacyToAnswers` — todas puras |
| `src/lib/onboarding/answersSchema.ts` | Create | `buildAnswersSchema(def)` + `EventFormAnswersSchema` (permisiva, D6) |
| `src/lib/validation/project.ts` | Modify | `CreateProjectDraftSchema` v2 (unión answers/legacy), `buildProjectDraftRpcParams` v2 (+p_form_answers) |
| `src/lib/actions/events.ts` | Modify | `createProjectDraft` v2 (rama canónica + transicional), `correctProjectEventAnswers` (Slice 3) |
| `src/stores/wizardStore.ts` | Create | draft answers zustand (patrón editorStore): eventType, customer, packageId/templateId, answers; back-nav preserva |
| `src/app/request/wizard/*` | Create | `WizardShell`, `TypeScreen` (5 cards, testids `type-card-*`), `SectionScreen` (RHF por sección + `AnswerField`), `ReviewScreen`, success view (`draft-success`/`draft-slug`) |
| `src/app/request/ProjectForm.tsx` | Delete (Slice 2) | Reemplazado por el wizard |
| `src/app/(admin)/admin/events/[id]/edit/page.tsx` | Modify | Rama `project_id` → `ProjectEventCorrection` |
| `src/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection.tsx` | Create | Panel ver/corregir/recalcular (Slice 3) |
| `src/components/ui/*` | Add | shadcn: card, input, textarea, label, select, toggle-group, field (base-ui; verificar reglas skill) |
| `supabase/migrations/20260829000017_events_form_answers.sql` | Create | `form_answers jsonb NOT NULL DEFAULT '{}'` + **revoke select table-level + re-grant columna a columna SIN form_answers** (patrón 00006; auto_expose_new_tables) |
| `supabase/migrations/20260829000018_packages_capabilities.sql` | Create | `capabilities jsonb NOT NULL DEFAULT '[]'` + seed idempotente (D4) |
| `supabase/migrations/20260829000019_rpc_create_project_draft_v2.sql` | Create | RPC v2: `+p_form_answers`, drop firma v1, `events.template=definition_ref`, grants re-verificados |
| `e2e/create-project-draft.spec.ts` | Modify | Anchors wizard in-slice (cards, secciones, package/template en Revisar, draft-success) |
| `e2e/admin-correct-project-event.spec.ts` | Create | Slice 3: admin corrige guestCount → sync verificado |

## Testing Strategy

| Layer | Qué | Cómo |
|---|---|---|
| Unit (`pnpm test`, hermético) | registry merge (base+boda, unknown→base), `filterFormDefinition` (gated/ungated/mismo form/IDs desconocidos), transforms (mapeo cols+config, hermético byte-idéntico, answers vacíos→default), `buildAnswersSchema` (árbol válido/oculto-ausente/inválido), wizardStore (back-nav preserva), `legacyToAnswers`, params v2 | vitest node-env, RED-GREEN |
| Integration (`pnpm test:integration`, stack 553xx) | migraciones idempotentes (form_answers ×2, seed capabilities ×2), RLS no-fuga (`form_answers` anon 42501, vista no proyecta), RPC v2 (atomicidad, `form_answers` persistido, `events.template` correcto, anon denied, prosecdef=f, rollback 23505), `correctProjectEventAnswers` (ambos blobs consistentes) | vitest + supabase-js service/admin/anon |
| E2E (`pnpm test:e2e`, :3100) | flujo público completo (card→Tu evento→Información→Revisar→crear→draft-success, slug 404), RequestForm intacto; Slice 3: corrección admin re-deriva config | Playwright Chromium, anchors in-slice |

Sin deps nuevas (`package.json` sin cambios; `@hookform/resolvers` NO).

## Migration / Rollout

Slice 1 (~350 L): onboarding lib + 3 migraciones + action v2 (rama legacy) + tests. **Rollback**: revert action a v1 (RPC v1 intacto mientras la firma v1 exista — se dropea recién en v2; revert del PR restaura) + revert migraciones (aditivas; revoke/regrant simétrico). Slice 2 (~350 L): wizard + shadcn + delete ProjectForm + rama legacy eliminada + e2e. **Rollback**: revert del PR (vuelve ProjectForm; la rama legacy vuelve con él). Slice 3 (~250 L): panel corrección + action + e2e. **Rollback**: revert del PR (panel standalone). Sin migración de datos (`'{}'` default; drafts pre-onboarding degradan en admin). Sin bump de `config_version`.

## Open Questions

- Ninguno bloqueante. Nota: `draft_config` sigue siendo el blob del editor legacy (backfill/drop pendiente ADR-0007) — fuera de scope; la publicación de project events (publishEvent lee draft_config) queda como follow-up documentado.