# Exploración — event-onboarding: formulario declarativo multi-step guiado

**Change**: `event-onboarding`
**Proyecto**: `novi` — `/home/emflocar/novi`
**Fecha**: 2026-08-28
**Modo**: openspec (réplica en Engram `sdd/event-onboarding/explore`)
**Base**: main `d20f0df` (sprint1-sales-machine mergeado, PRs #47–50; astro-pattern-system mergeado PRs #45–46, pendiente de archivar)

---

## 1. Resumen ejecutivo

`/request` hoy es una página con DOS sistemas de captura: `ProjectForm` (self-serve: package → template → 6 campos de evento + builder mínimo de `hero` sobre `InvitationConfig`) y `RequestForm` (asesoría → `service_requests`). El cambio objetivo es convertir el formulario en un **onboarding guiado multi-step** con **definición declarativa** (`EventFormDefinition`), dinámico por tipo de evento y filtrado por capacidades del paquete, con UN solo sistema de captura que Novi completa/corrige después (project draft → revisión Novi → published).

**Hallazgo central**: la arquitectura declarativa ya existe y encaja — `InvitationConfigSchema` ya porta la mayoría de destinos de respuestas (grupos B/C/D), el machinery `CONTROL_TYPES`/`CONTROL_BEHAVIOR`/`options`/`select` es el precedente exacto para campos declarativos, y `templates/registry.ts` + `buildEditorModel` son el patrón para un registro de definiciones. Lo que NO existe: (1) un blob de respuestas brutas (form answers) separado de `invitation_config`; (2) IDs de capacidad estructurados en `packages` (`features` es copy display, no gates); (3) upload anónimo a Storage (las policies de `invitation-assets` son admin-only desde `20260823000002`); (4) un flujo admin que complete/corrija projects (el editor lee `draft_config` + `events.template` con default `basic-event-v1` — invisible para el blob comercial `invitation_config`).

**Recomendación**: registro central `EventFormDefinition` por tipo de evento (base compartida + deltas por tipo) + matriz de capacidades por paquete (IDs en `packages.capabilities`) que FILTRA secciones/campos visibles; respuestas crudas en `events.form_answers jsonb` (nuevo, privado) + capa de transform pura `answers → events structured cols + invitation_config`; wizard RHF por-step sobre store zustand (patrón editorStore) sin dependencias nuevas (`@hookform/resolvers` NO está instalado; el patrón del repo es `safeParse` manual). Primer SDD: fundación + steps 1–2 + 4; step 3 (recursos/visuales) diferido (requiere signed-URL upload + campos aditivos de `InvitationConfig`).

---

## 2. Mapa del estado actual (verificado en código)

### 2.1 `/request` — página y formularios

- `src/app/request/page.tsx`: landing editorial (scope `.landing`, tokens `--ivory/--ink/--muted-warm/--line`) con dos secciones: `ProjectForm` ("Crea tu proyecto al instante") + `RequestForm` ("¿Prefieres que te asesoremos?").
- `src/app/request/ProjectForm.tsx` (client, RHF `useForm`): captura customer `{name,email,phone}`, `packageId`, `templateId` (limitado por `package_templates` vía anon client), `eventType` (select boda/xv/cumpleanos/otro), `celebrant`, `eventDate`, `eventTime`, `location`, honeypot `website`, idempotencyKey. Bootstrapea `InvitationConfig` desde `getTemplate(definition_ref).defaultConfig` y edita SOLO `hero.title/subtitle` vía `applyConfigEdit`. Valida con `CreateProjectDraftSchema.safeParse` en cliente y llama `createProjectDraft` (Server Action). Markup: `<label>`+`<input>`/`<select>` crudos — **NO usa shadcn Field/FieldGroup** (solo `button.tsx` está instalado en `src/components/ui/`).
- `src/app/request/RequestForm.tsx` + `request-form.test.tsx`: asesoría → `submitServiceRequest` → `service_requests` (segundo sistema de captura, ver §5.9).

### 2.2 Contrato de validación y acción

- `src/lib/validation/project.ts`: `CreateProjectDraftSchema` — `customer{name,email?,phone?}`, `packageId uuid`, `templateId uuid`, `event{type enum, celebrant?, date?, time?, location?}`, `invitationConfig: z.record(z.string(), z.unknown())` (structure-only; el blob completo se re-valida contra `InvitationConfigSchema` en la acción), `honeypot?`, `idempotencyKey` (regex `^[A-Za-z0-9_-]{16,128}$`). Funciones puras: `normalizeCreateProjectDraftInput`, `fingerprintSource` (email → `key:hash` fallback), `hydrateEventConfig` (inyecta identidad del evento al blob con semántica `updateSection`), `buildProjectDraftRpcParams`, `applyConfigEdit` (shallow-merge de sección, semántica del editor), `isLoopbackUrl`.
- `src/lib/actions/events.ts` `createProjectDraft`: honeypot → hash HMAC (`hashRequestValue`) → rate limit (`consume_service_request_rate_limit`, 3/600s default, env `PROJECT_DRAFT_RATE_LIMIT_*`) → `assertLocalNoviStack()` (loopback + sonda identidad `service_requests`) → validación app-side de `templates.definition_ref` contra `templateRegistry` → parse estricto `InvitationConfigSchema` del blob hidratado → `rpc("create_project_draft", params)` vía service-role (`bypassrls`). Respuesta `{projectId, slug, secureDraftLink}`.

### 2.3 RPC `create_project_draft` (migración `20260828000016`)

`SECURITY INVOKER`, `set search_path = public`, execute revocado de anon/public, grant a `service_role` + `authenticated`. Transacción única: valida template/paquete/junction → insert `customers` → `orders` (snapshot de precio) → `projects` (slug con retry 23505 `-2`, `-3`…) → `events` (columnas estructuradas + `invitation_config`). **El insert de `events` NO setea `template`** → cae al default `basic-event-v1` aunque el proyecto use `editorial-calida-v1` (ver §5.4). Retorna `{project_id, event_id, slug}`.

### 2.4 `InvitationConfig` + templates

- `src/lib/validation/invitation.ts`: secciones `event{name,slug,type,date,time,location,description,protagonists}`, `hero{title,subtitle,image}`, `countdown`, `gallery[]` (≤12), `location{name,address,mapsUrl,description}`, `rsvp{enabled,text,whatsappNumber}`, `theme` (11 tokens + trío `fontSerif/fontSans/fontScript` aditivos, `config_version` = 1), `intro{story,guestLabel}?`, `photoShare{url,pending}?`, `musicUrl?`. `publishableSchema`: `event.date` + `hero.title` no vacíos. Patrón ADR-0006: campos aditivos `nullable().optional()` SIN bump de versión ni migrador.
- `src/templates/registry.ts`: `templateRegistry` `as const` (`basic-event-v1`, `editorial-calida-v1`, `elegante-v1`), `getTemplate`/`isValidTemplateId`. Cada template: `defaultConfig`, `renderOrder`, `compose.tsx`, `definitions.ts` (`ComponentDefinition[]`). El formulario ya bootstrapea config desde `defaultConfig`.

### 2.5 Machinery declarativo del editor (precedente directo)

- `src/lib/editor/definitions.ts`: `CONTROL_TYPES = [text, textarea, color, date, time, toggle, image, select]`; `FieldDefinition{path: FieldPath, label, control, nullable, placeholder?, maxLength?, max?, fallbackKey?, displayFallback?, options?: {label,value}[], help?, required?}`; `ComponentDefinition{sectionId, label, tab, panel: fields|bespoke}`. `FieldPath` tipa rutas de 1 nivel en `InvitationConfig` (dead key falla `tsc` en el sitio de declaración).
- `src/lib/editor/controls.ts`: `CONTROL_BEHAVIOR` — tabla pura `{inputType, resolve, commit}` por control; `select: {inputType:"select", resolve, commit}` compartiendo primitivas genéricas.
- `src/lib/editor/fieldValues.ts`: `readAtPath`, `resolveFieldValue` (valor → fallbackKey → displayFallback → ""), `commitFieldValue` (""→null iff nullable), `resolveSelectOptions` (pure, DOM-free).
- `src/lib/editor/generateEditorModel.ts`: `buildEditorModel(defs)` agrupa por `tab.id` en orden de primera aparición — tabs/paneles derivan de datos, cero literales de template.
- `src/app/(admin)/admin/events/[id]/edit/DefinitionField.tsx`: ÚNICO componente que switchea por control (solo render); rama `select` → `<select>` con `options` + opción vacía si nullable.
- `src/stores/editorStore.ts`: `updateSection` (shallow-merge de secciones objeto) + `updateRootValue` (scalar raíz `musicUrl`).
- **`select` es machinery-only (Opción A de astro-pattern-system): cero instancias de campo.** Implicación: el vocabulary de controles del formulario debe ser hermano del editor (misma forma de `options`, mismas semánticas de commit), pero escribiendo ANSWERS (no config).

### 2.6 Componentes shared (latentes)

`src/invitations/shared/components/`: `InviteBlock` (jerarquía familia → nombres[] → cta, consumida por `inviteSegments` puro), `DetailsCards` (pares `"detalle; valor"` vía `parseDetailPairs`), `MusicPlayer`, `ImageGallery`, `GuestGreeting`, `Countdown`, `MapEmbed`, `WhatsAppRSVP`. **Ningún template consume InviteBlock/DetailsCards aún** (registry-only, confirmado en sprint1 explore §4.2). Son targets naturales de los grupos B (anfitriones/familia → `InviteBlock`) y B/D (dress code/regalos → `DetailsCards`).

### 2.7 Supabase — migraciones, RLS, Storage

- Tablas: `customers` (00011), `orders` (00012), `projects` (00013), `events` evolucionado (00014: `project_id` FK, `type/celebrant/date/time/location`, `invitation_config jsonb NOT NULL DEFAULT '{}'`), RLS + vista `published_invitations` (00015), RPC (00016). Catálogo `packages/templates/package_templates` (00002–00004, seed 00010: Básico 149000 / Premium 399000; Básico→basic-event, Premium→basic+editorial).
- RLS private-first: anon 0 filas en `customers/orders/projects`; `events` solo `project_id` anon-granted (CHAR-002); `published_invitations` (security_invoker) proyecta SOLO `published_config` + `template_key`. Catálogo: anon SELECT, admin write.
- Storage `invitation-assets`: bucket público; policies de escritura **admin-only** desde `20260823000002` (`invitation-assets authenticated admin {insert,update,delete}`); verificado por `tests/integration/storage-policies.test.ts` (anon upload ❌). `src/lib/storage/paths.ts` valida solo `events/{eventId}/(gallery|hero)/…`; `upload.ts` 12/5MB/MIME; `src/lib/actions/storage.ts` `uploadGalleryImage` admin-gated (lee `draft_config` para el límite — no aplica a project events). **No existe patrón de upload anónimo** (service_requests es texto puro).

### 2.8 Admin (el "Novi completa/corrige" de la decisión 2)

- `/admin/events` lista `events` (template por `events.template`); `/admin/events/[id]/edit` lee `draft_config` (NO `invitation_config`) y deriva definitions de `events.template`. Un event de project (creado por el RPC) tiene `draft_config='{}'` (default) → el editor mostraría el panel config-invalid; el blob comercial es invisible. **El admin HOY no puede completar/corregir un project event con el editor** (§5.4).
- `/admin/requests` = bandeja `service_requests` (asesoría) — superficie separada de projects.

### 2.9 Tests existentes (impacto de un cambio)

- Unit: `events.test.ts` (createProjectDraft: happy, validación, honeypot, HMAC, guard, INVALID_TEMPLATE, RATE_LIMITED, DB_ERROR), `project.test.ts` (schema + puras), `request-form.test.tsx`, `fieldValues.test.ts`, `generateEditorModel.test.ts`, `definitions.test.ts` (completitud).
- Integration (`tests/integration/`): `rpc-create-project-draft.test.ts` (atomicidad, retry 23505, rollback, anon unreachable), `commercial-private.test.ts` (RLS), `storage-policies.test.ts`, `catalog.test.ts`.
- E2E: `e2e/create-project-draft.spec.ts` pinea labels exactos ("Tu nombre completo", "Email", testids `package-select`/`template-select`, "Título principal", botón "Crear proyecto", `draft-success`/`draft-slug`) — un wizard rompe estos anchors → actualización in-slice obligatoria.

---

## 3. Ajuste del modelo de datos (¿dónde persisten las respuestas?)

| Grupo (decisión 1) | Campos | Destino HOY en el modelo |
|---|---|---|
| A. Esenciales | tipo, celebrante, fecha, hora, lugar | columnas estructuradas `events.type/celebrant/date/time/location` ✅ + `invitation_config.event.*` (hydrate) |
| A. Esenciales | **dirección del lugar** | `invitation_config.location.address` ✅ (existe, sin campo en el form) |
| A. Esenciales | **nº aprox. invitados**, **info adicional del evento** | SIN destino: `event.description` existe en config (info adicional); invitados no tiene campo — nuevo (form_answers; columna solo si RSVP/cupos lo necesita) |
| B. Contenido | nombres protagonistas, padres/anfitriones/familia, mensaje/dedicatoria, bienvenida, info celebración, dress code, regalos, contacto/RSVP | `invitation_config`: `event.protagonists`, `intro.story`, `hero.title/subtitle`, `rsvp.*`, `location.*` ✅. Dress code/regalos/anfitriones: SIN campo — aditivos (p. ej. `intro.dressCode`, `details[]` para `DetailsCards`, `intro.hosts` para `InviteBlock`) con patrón ADR-0006 |
| C. Recursos | fotos, música, logo/elementos gráficos | `gallery[]`, `hero.image`, `musicUrl` ✅ (destinos existen) — pero upload anónimo NO existe (§5.3) |
| D. Visuales | colores, estilo/estética, tipografía, elementos incluir/evitar | `theme.*` (11+3 tokens) ✅ — solo faltan "estilo/estética" e "incluir/evitar" (aditivos en `theme` o `intro`) |

**Conclusión**: `InvitationConfigSchema` ya cubre la mayoría de destinos; el formulario no necesita reescribir el modelo de config. Lo que falta es: (1) un blob de **respuestas crudas** (form answers) — el pipeline del usuario dice `Event Type → Form Definition → Package capabilities → visible fields → **Project data** → InvitationConfig`, y "Project data" no existe como entidad; (2) campos aditivos de config para B/D; (3) la dirección de la transform answers→config como capa pura testeable.

### Opciones de persistencia de answers

| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| **P1: `events.form_answers jsonb NOT NULL DEFAULT '{}'`** (nueva columna, privada) | Blob declarativo arbitrario para el árbol de answers; transform pura lo mapea; admin review lee raw + config editable; una sola columna para toda la evolución del form; RLS: NO grant a anon (patrón CHAR-002: solo `project_id` es anon-readable) | Nueva migración + param en el RPC; los fields queryables (guest_count) no son columnas | **Recomendada** — casa con la pipeline "Project data" y con el form declarativo |
| P2: extender columnas estructuradas por cada campo | Queryable | ALTERs infinitos conforme el form crece; contradictorio con "declarativo" | Rechazada |
| P3: answers SOLO dentro de `invitation_config` | Sin blob nuevo | Conflaciona "qué quieres" con "cómo se ve" (decisión 4 del usuario); campos sin destino config (invitados, estilo) no caben; rompe form≠editor | Rechazada (pero los campos aditivos de config SÍ se necesitan igual) |

**Alternativa razonable a P1**: `projects.form_answers` — pero el evento es la unidad de producción (transform escribe a `events` de todos modos) y el editor es per-event; `events` es el hogar natural. Nota: `events` ya porta 3 blobs (`draft_config`, `invitation_config`, `published_config`); sumar `form_answers` exige documentar el rol de cada uno (la eventual backfill/drop de `draft_config` ya está pendiente — ADR-0007).

---

## 4. Opciones para `EventFormDefinition`

### 4.1 Forma del registro (composición)

Pipeline del usuario: `Event Type → Form Definition → Package capabilities → visible fields/sections → Project data → InvitationConfig`. Traducción a tipos:

```ts
type EventType = "boda" | "xv" | "cumpleanos" | "otro";      // reusar el enum del schema

type FormField = {
  id: string;                    // key estable: "event.type", "people.novios[].nombre", "content.dressCode"
  label: string;                 // español exacto (contrato e2e si aplica)
  control: FormControlType;      // text | textarea | date | time | select | toggle | file-upload | color | email | phone
  options?: { label: string; value: string }[];   // MISMA forma que FieldDefinition.options (machinery select)
  required?: boolean;            // publish-gate; opcional = "Novi lo pedirá después"
  placeholder?: string; help?: string; maxLength?: number;
  capability?: string;           // gate: solo visible si el paquete tiene la capacidad
  mapsTo?: { path: FieldPath; transform?: "identity" | "trim" | "upperFirst" }; // → InvitationConfig
  eventTypes?: EventType[];      // exclusión/inclusión por tipo (o via delta del tipo)
};

type FormSection = {
  id: "event" | "people" | "content" | "media" | "invitation";  // árbol del usuario
  step: 1 | 2 | 3 | 4;           // "Tu evento" | "Información" | "Tu invitación" | "Revisar"
  label: string;                 // título de la pantalla (una pregunta concreta por pantalla)
  fields: FormField[];
};

type EventFormDefinition = { eventType: EventType; sections: FormSection[] };
```

- **Base compartida + delta por tipo**: `baseEventFormDefinition` (event/people/content/media/invitation comunes) y `eventTypeOverrides: Record<EventType, Partial<EventFormDefinition>>` (boda: novios, ceremonia, recepción, dress code, RSVP; xv: quinceañera, padrinos, vals, etc.). `getEventFormDefinition(eventType)` = merge puro (patrón `templateRegistry` + `buildEditorModel`). Funciones puras → TDD hermético.
- **Filtro de capacidades**: `filterFormDefinition(def, capabilities: string[])` → secciones/campos visibles. Los gates de campo se evalúan contra `packages.capabilities` (IDs estructurados — ver §5.5). Paquetes comparten el MISMO form (decisión 5: Básico/Pro/Premium = mismas preguntas, capacidades distintas).
- **Transform**: `answersToInvitationConfig(answers, templateDefaultConfig)` + `answersToEventColumns(answers)` — puras, hermetic-testable. La transform se ejecuta en la Server Action (server-side) para que el cliente nunca arme config.

### 4.2 Comparación de enfoques

| Enfoque | Pros | Contras | Complejidad |
|---|---|---|---|
| **A. Registro central por tipo de evento + matriz de capacidades** (base + deltas + filter) | Un solo source of truth; form template-agnostic (el form NO depende de qué plantilla se elija); paquetes comparten form; pipeline exacto del usuario; reusa `registry.ts` + `buildEditorModel` patterns | Merge base+delta es un paso de composición que hay que testear; requiere `packages.capabilities` | Media |
| B. Form definitions por template (hermano de `ComponentDefinition`) | Consistencia con el editor | Conflaciona form con plantilla (decisión 4: form ≠ editor); el form alimenta CUALQUIER template; el template se elige DENTRO del wizard — el form no puede depender de él; duplicación por template | Media |
| C. Definitions por tipo SIN base + gates hardcodeados en JSX | Rápido de prototipar | Violenta la decisión 5 ("NO giant JSX-conditional form"); duplicación entre tipos; gates de paquete en JSX | Alta (mantenimiento) |
| D. Form único universal (todos los campos siempre) | Cero composición | Pregunta info que no aplica (viola "nunca pidas info que no necesitas aún"); UX pobre; contradice decisión 3 | Baja (implementación) / Alta (UX) |

### 4.3 Wizard UI (RHF + zod entre steps)

- `@hookform/resolvers` **NO está instalado** (verificado en `package.json`); el patrón del repo es RHF `register` + `safeParse` manual al submit. Opciones:
  - **W1 (recomendada): store zustand de draft answers** (patrón `editorStore`: estado puro + acciones puras, test hermético) + RHF por step con su zod step-schema + `safeParse` manual al avanzar; al final se envía el árbol completo de answers. Sin dependencias nuevas.
  - W2: un solo RHF con todos los steps montados (hidden) — validación acoplada, render desperdiciado, complejidad de "step" manual.
  - W3: instalar `@hookform/resolvers` + `zodResolver` — estándar, pero dependencia nueva sin necesidad técnica clara (el patrón del repo ya funciona); requeriría justificación en proposal.
- **shadcn**: el wizard debe componer con `FieldGroup`/`Field`/`Select`/`ToggleGroup`/`FieldSet` (reglas del skill shadcn). Hoy solo `button.tsx` está instalado; `pnpm dlx shadcn@latest add` traería los primitivos (base: `base-nova` → base-ui, RSC: true). Los forms actuales usan markup crudo — el wizard es la oportunidad de alinear con la convención shadcn, pero cada componente nuevo debe respetar las reglas (data-invalid/aria-invalid, sin space-y, size-*, iconos data-icon).
- **Preguntas por pantalla**: "una pregunta concreta por pantalla" (decisión 3) — la granularidad real (un field vs un grupo de fields afines por pantalla) es decisión de design, pero el `step` del section es el ancla.

---

## 5. Gaps y riesgos

1. **Upload anónimo de recursos (grupo C) — riesgo alto.** Policies de `invitation-assets` = admin-only. Sin customer auth (Sprint 1, ADR-0007 D3), las opciones son: (a) **signed upload URLs** (`createSignedUploadUrl` vía la Server Action con service-role) para un path exacto — autorización por-firma, sin policy nueva, seguro para intake público; (b) policy anon insert permissive con prefijo de path — riesgo de abuso; (c) diferir el grupo C (step 3) al segundo SDD. El path scheme actual (`events/{id}/gallery|hero/`) no sirve para pre-creación → paths `drafts/{uploadId}/...` y copy/move a `events/{eventId}/` en la acción (service-role). **Recomendación: diferir step 3 al segundo SDD; usar signed URLs cuando llegue.**
2. **Flujo admin "Novi completa/corrige" hoy roto para project events.** El editor lee `draft_config` + `events.template`; el RPC escribe `invitation_config` y NO setea `events.template` (default `basic-event-v1`). Consecuencias: (a) el editor abre un event de project con `draft_config='{}'` → panel config-invalid; (b) definitions/Preview usan el template equivocado; (c) la lista admin muestra el template default. El event-onboarding necesita (en este SDD o el siguiente, al menos documentado): editor lea `invitation_config` para project events y resuelva el template por `projects.template_id → templates.definition_ref` (join). La decisión 2 del usuario (UN sistema de captura que Novi completa) depende de esto — secuenciar temprano.
3. **Firma del RPC + tests de integración.** Añadir `p_form_answers jsonb` → migración nueva (param extra, `security invoker` intacto, revoke/grant re-verificados) + actualizar `tests/integration/rpc-create-project-draft.test.ts`. El parámetro `p_invitation_config` ya existe — la transform la hace la acción, el RPC solo persiste.
4. **Backward-compat con drafts existentes.** Projects creados pre-cambio tienen `invitation_config` mínimo (hero) y SIN `form_answers`. El review admin debe degradar con gracia (answers ausentes → mostrar config). Sin migración de datos (blob nuevo default '{}').
5. **`packages.features` es copy display, no gates.** Seed: `["Hasta 50 invitados", "RSVP básica", …]` — strings, no IDs. La matriz de capacidades necesita IDs estructurados: nueva columna `packages.capabilities jsonb` (p. ej. `["photos","music","logo","rsvp","guests-50"]`) o reutilizar `features` con contrato ID — recomendado columna nueva (aditiva, tabla privada, sin riesgo RLS).
6. **Anchors e2e rotos.** `create-project-draft.spec.ts` pinea labels y testids del ProjectForm actual; el wizard los cambia → actualización in-slice del spec (convención repo: e2e edits in-slice sobre drift documentado, como schema-driven-editor).
7. **Rate-limit fingerprint sin email.** `fingerprintSource` usa email si existe, si no `key:{hash}`. Un wizard que pide email tarde (step 2+) debilita el fingerprint → capturar email en step 1 o aceptar el fallback (ya existe).
8. **Honeypot + idempotencyKey multi-step.** Se preservan intactos: un único submit al final del wizard con la misma semántica (honeypot descartado, key por sesión de wizard).
9. **Segundo sistema de captura (RequestForm).** La decisión 2 ("UN solo sistema de captura") choca con el `RequestForm` de asesoría → `service_requests`. Pregunta de scoping para el usuario: ¿deprecar/eliminar la sección asesoría, o convertirla en entrada que TAMBIÉN crea project draft? Recomendado: NO tocar en este SDD (back-compat), documentar como cambio futuro.
10. **TDD estricto.** El registro + filter + transform + step-schemas son lógica pura → RED-GREEN hermético (runner `pnpm test`). El wizard UI debe ser thin (patrón: lógica pura + componente delgado, como `useCountdown`/`InviteBlock`). `@hookform/resolvers` evitaría parte del testing manual, pero no está en el stack.
11. **RLS de la columna nueva.** `form_answers` jamás anon-granted (patrón CHAR-002: solo `project_id` es anon-readable; la vista `published_invitations` ya proyecta solo `published_config`). Test de integración de no-fuga (comercial-private o rls-matrix).
12. **`events.type` en el RPC vs enum del form.** El RPC acepta `text`; el schema valida enum boda/xv/cumpleanos/otro — la definición del form reusa ese enum; tipos nuevos (p. ej. "baby shower") requerirían actualizar schema + RPC + CHECKs de `service_requests` (no tocar ahora).

---

## 6. Recomendación

**Enfoque A (registro central por tipo + matriz de capacidades) + persistencia P1 (`events.form_answers`) + wizard W1 (zustand + RHF por-step, sin deps nuevas).**

Rationale:
- Es el ÚNICO enfoque que implementa literalmente la pipeline del usuario (Event Type → Form Definition → Package capabilities → visible fields → Project data → InvitationConfig) sin JSX condicional (decisión 5).
- Reusa los patrones probados del repo: `templateRegistry` (registro de datos), `buildEditorModel` (derivar estructura desde definiciones), `CONTROL_BEHAVIOR`/`options`/`resolveSelectOptions` (vocabulary de controles puro + render por-switch), `editorStore` (estado puro + test hermético), ADR-0006 (campos aditivos de config sin migrador).
- Form ≠ editor se mantiene: el form escribe ANSWERS; la transform (server-side, pura) produce `invitation_config`; el editor sigue siendo la superficie de "cómo se ve exactamente".
- `form_answers` como blob privado da el "Project data" intermedio que la decisión 2 necesita para el review admin (Novi ve las respuestas crudas + el config editable).

## 7. Pipeline (sketch de diseño)

```
Cliente (wizard)                          Servidor (Server Actions)                    DB / Render
─────────────                            ────────────────────────                      ─────────────
Event Type (step 1 select) ──► getEventFormDefinition(eventType)          (registro base + delta por tipo)
  │                                      │
Package (step 1 select) ──► capabilities(packageId) ──► filterFormDefinition(def, caps)
  │                                      │                    (secciones/campos visibles)
  ▼                                      ▼
Steps 1..4 renderizan SOLO campos visibles (RHF por-step + store zustand)
  │  (honeypot + idempotencyKey en el form raíz)
  ▼  submit (árbol completo de answers)
createProjectDraft v2 (action)
  ├─ validate: EventFormAnswersSchema (zod derivado del registro)
  ├─ honeypot + rate-limit + guard (intactos)
  ├─ transform puro: answers → events structured cols (type/celebrant/date/time/location + nueva guest_count si aplica)
  │                 answers → invitation_config (merge sobre template.defaultConfig, semántica updateSection)
  ├─ InvitationConfigSchema.safeParse (strict boundary, igual que hoy)
  └─ rpc create_project_draft(…, p_form_answers, p_invitation_config) → customer→order→project→event (transacción)
                                          │
Admin review (siguiente SDD): editor lee invitation_config + form_answers para project events,
  template por projects.template_id → definition_ref → publishEvent → published_invitations → /[slug]
```

## 8. Sugerencia de slicing para el primer SDD

Presupuesto de review 400 líneas (config.yaml) + TDD estricto → el primer SDD NO debe abarcar las 4 steps.

- **Slice 1 (fundación, PR grande)**: tipos `EventFormDefinition` + registro base + definición `boda` (delta) + `getEventFormDefinition` + `filterFormDefinition` (capacidades) + `answersToInvitationConfig`/`answersToEventColumns` + migración `events.form_answers` + `packages.capabilities` (seed) + RPC param + `createProjectDraft` v2 (schema answers + transform) + tests unit/integración + fix del template del RPC (`p_template_id` → setea `events.template` con el definition_ref correcto, o el editor resuelve por join — decisión de design).
- **Slice 2 (UI steps 1–2 + 4)**: shell del wizard (zustand + RHF por-step) + step 1 "Tu evento" (essentials + package/template) + step 2 "Información" (contenido grupo B) + step 4 "Revisar" (resumen + submit) — reemplaza los campos de evento del ProjectForm; e2e `create-project-draft.spec.ts` actualizado in-slice. **Step 3 "Tu invitación" (recursos C + visuales D) DIFERIDO**: requiere signed-URL upload (riesgo §5.1) + campos aditivos de `InvitationConfig` (dress code/regalos/anfitriones/estilo).
- **Siguientes SDDs**: step 3 (uploads signed-URL + aditivos config + `InviteBlock`/`DetailsCards` consumidores), flujo admin completa/corrige (editor ↔ `invitation_config` + template por join), deprecación de `RequestForm`/asesoría (decisión de producto pendiente).

Alternativa: si el usuario quiere ver el wizard completo antes, el primer SDD podría ser solo la fundación (Slice 1) y el segundo las 4 steps — pero 4 steps de una vez excede el presupuesto de review y arrastra el riesgo de storage.

## 9. Riesgos top

1. Storage anónimo (grupo C) — diferir step 3; signed URLs cuando llegue.
2. Admin no puede completar/corregir project events hoy (editor lee `draft_config` + template default) — secuenciar el fix temprano; al menos documentar el gap en este SDD.
3. Firma del RPC + migración + tests de integración (rpc-create-project-draft) — cambios acotados pero obligatorios.
4. Anchors e2e del flujo público — actualización in-slice inevitable.
5. Backward-compat de drafts existentes sin `form_answers`.
6. `packages.features` sin IDs de capacidad — columna nueva `capabilities` + seed.
7. TDD estricto: la fundación (registro/filter/transform/schemas) es 100% pura → hermético; el wizard UI thin.
8. RLS de `form_answers` (nunca anon-readable) — test de no-fuga.
9. Pregunta de producto abierta: destino de `RequestForm` (asesoría) bajo "UN solo sistema de captura".

## Ready for proposal

**Sí.** El cambio está bien definido: fundación declarativa + wizard steps 1–2+4 en el primer SDD, step 3 diferido. El proposal debe confirmar con el usuario: (a) destino del `RequestForm` de asesoría; (b) si el primer SDD incluye el fix del flujo admin (editor ↔ invitation_config) o solo la fundación + UI pública; (c) granularidad de "una pregunta por pantalla" (un field vs grupo afín).