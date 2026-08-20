# Exploration: novi-mvp-invitaciones — MVP Plataforma de Invitaciones Digitales

**Change**: `novi-mvp-invitaciones`
**Project**: `novi` — `/home/emflocar/novi`
**Date**: 2026-08-20
**Mode**: `openspec` (réplica Engram híbrida)
**Execution mode**: `interactive` | **Delivery strategy**: `ask-always` | **Review budget**: 400 líneas

---

## Current State

**Proyecto greenfield puro.** Verificado en disco:

- `openspec/config.yaml` existe (stack: Next.js 15 + TS 5 + Tailwind 4 + Supabase + Zustand + RHF + Zod). No hay `package.json`, no hay `src/`, no hay `app/`, no hay migraciones Supabase, no hay `supabase/` local. `git` no inicializado según config.
- `openspec/specs/` vacío (sin specs fuente). `openspec/changes/archive/` vacío.
- `.atl/skill-registry.md` generado 2026-08-20 — todos los skills son user-scoped; `shadcn` y `framer-motion` marcados como relevantes para Novi.
- Runtime: Node 26.5.0, pnpm 11.22, Supabase CLI 2.109 disponible, sin proyecto Supabase linkeado aún.
- Config declara `strict_tdd: false` hasta scaffolding; `artifact_store.mode: openspec`, `delivery_strategy: ask-always`.

**Implicaciones**: No hay patrones existentes que respetar ni deuda que migrar. Toda decisión es fundacional y quedará como precedente. Ventaja: libertad total para imponer App Router + Server Components + RLS desde día 1. Riesgo: sin validación empírica de `draft_config`/`published_config`, routing `/[slug]` vs `/admin`, ni Storage RLS hasta que exista el primer deploy.

**Principios App Router que condicionan el diseño** (Next.js 15):

- `app/` router con Route Groups `(admin)` vs `app/[slug]` — colisión de slug con rutas reservadas debe resolverse con `routeGroups` + validación de slug.
- Server Components por defecto; Client Components solo donde hay interactividad (Countdown, RSVP form, Gallery lightbox, Music player). El `InvitationRenderer` debe respetar ese boundary.
- `generateMetadata` + `fetch` cacheable para página pública; editor es 100% client con Zustand.
- Supabase SSR requiere `@supabase/ssr` (`createServerClient` / `createBrowserClient`) — no `@supabase/supabase-js` directo en Server Components.
- Supabase Storage: URLs públicas vs signed; optimización vía `next/image` con `remotePatterns` para `*.supabase.co`.

---

## Affected Areas

> Todas son áreas **a crear** (no hay archivos existentes). Se listan como paths objetivo para que `sdd-propose`/`sdd-spec`/`sdd-design` tengan trazabilidad.

- `app/(admin)/layout.tsx` + `app/(admin)/admin/page.tsx` — shell admin (lista de eventos)
- `app/(admin)/admin/events/page.tsx` — listado + creación de eventos
- `app/(admin)/admin/events/[id]/edit/page.tsx` — **editor** (client, Zustand, paneles + preview)
- `app/[slug]/page.tsx` — **página pública** (Server Component, solo `published_config`, 404/pending states)
- `app/layout.tsx` + `app/globals.css` — Tailwind 4 + fonts (theme por invitación)
- `lib/supabase/client.ts` + `lib/supabase/server.ts` + `lib/supabase/middleware.ts` — factories SSR
- `lib/supabase/schema.sql` / `supabase/migrations/*` — tabla `events`, RLS, índices, Storage buckets
- `lib/validation/event.ts` + `lib/validation/invitation.ts` — Zod schemas (compartidos cliente/servidor)
- `stores/editorStore.ts` — Zustand store del editor (single source para preview)
- `components/invitations/InvitationRenderer.tsx` — **componente central compartido**
- `components/invitations/sections/*` — Hero, Countdown, EventInfo, Gallery, Location, RSVP, Footer, Music
- `templates/registry.ts` + `templates/basic-event-v1/*` — registro + config + secciones del template MVP
- `components/ui/*` — shadcn/ui (Button, Input, Card, Dialog, etc.)
- `lib/storage/paths.ts` + `lib/storage/upload.ts` — convención de paths + helpers Storage
- `lib/slug.ts` — generación + validación + colisión de slugs
- `middleware.ts` — refresh de sesión Supabase (si se usa Auth para admin)
- `next.config.ts` — `remotePatterns` para Supabase Storage + `images` config
- `openspec/specs/*` — specs fuente que se crearán tras esta exploración

---

## Approaches

### 1 — Modelado `draft_config` / `published_config`

**Contexto**: Spec mínima exige `id, slug, name, type, template_id, status, draft_config, published_config, created_at, updated_at, published_at`. Separación draft/published es invariante del dominio. Pregunta: ¿cómo modelar el contenido dentro de `*_config`?

#### Opción 1A — `jsonb` único por estado (recomendada)

Una columna `draft_config jsonb NOT NULL DEFAULT '{}'` y otra `published_config jsonb`. Todo el contenido de la invitación (hero, gallery, rsvp, theme) vive dentro del JSON validado por Zod en app, no por columnas.

- Pros: Evolución sin migraciones por cada campo nuevo; un solo `UPDATE` copia `draft_config → published_config` (publicación atómica); validación Zod es la fuente de verdad tipada; alinea con `InvitationRenderer` que recibe un objeto `InvitationConfig`.
- Cons: Menos queryable en SQL (no filtras por `hero.title` sin `->>`); riesgo de drift si Zod y DB no se mantienen sincronizados; payload jsonb puede crecer (gallery con muchas URLs) — mitigable con límite.
- Effort: Low

#### Opción 1B — Columnas normalizadas (una columna por campo)

`hero_title, hero_subtitle, hero_image, event_date, location_name…` + tablas hijas `event_gallery_images`.

- Pros: Queryable, constraints a nivel DB, RLS más fino por campo.
- Cons: Cada nuevo campo del editor = migración; publicación requiere copiar N columnas o sincronizar tablas hijas (más propenso a inconsistencia); Gallery ordenada requiere tabla + `position`; contradice la velocidad MVP.
- Effort: Medium-High

#### Opción 1C — Híbrida (jsonb + columnas extraídas)

`draft_config jsonb` + columnas generadas `slug`, `status`, `event_date timestamptz` extraídas para índices/queries.

- Pros: Combina flexibilidad jsonb con índices en campos críticos (fecha para ordenar, status para filtrar).
- Cons: Duplicación (fuente de verdad ambigua si diverjen); trigger o app debe mantener sincronía.
- Effort: Medium

> **Decisión para propose**: **1A** con índice `GIN` opcional si se necesita búsqueda, y columnas **solo** para `slug` (unique), `status` (enum), `template_id`, `published_at`, `event_date` denormalizada si hace falta ordenar listado admin por fecha de evento. El resto en `jsonb`.

---

### 2 — Sistema de Templates

#### Opción 2A — Registro tipado en código (recomendada para MVP)

`templates/registry.ts` exporta `Record<TemplateId, TemplateDefinition>` donde cada template declara `id, name, sections: SectionId[], defaultConfig: InvitationConfig, renderOrder`. `basic-event-v1` es la única entrada; secciones son componentes importables.

```ts
// templates/registry.ts
export const templates = {
  'basic-event-v1': { sections: ['hero','countdown','eventInfo','gallery','location','rsvp','footer'], ... }
} satisfies Record<TemplateId, TemplateDefinition>
```

- Pros: Tipado total (autocompletado, `InvitationConfig` inferido por template); `InvitationRenderer` itera `template.sections` sin `if` por template; añadir un template es añadir una entrada + carpeta; demuestra extensibilidad sin over-engineering.
- Cons: Requiere redeploy para nuevo template (aceptable en MVP sin CMS de templates).
- Effort: Low

#### Opción 2B — File-based con convención de carpetas + dynamic import

Cada `templates/<id>/config.ts` + `templates/<id>/sections/*` se auto-descubre vía `import.meta.glob` o fs scan.

- Pros: Menos boilerplate de registro; escalable a muchos templates.
- Cons: Descubrimiento dinámico complica tipado y tree-shaking; orden de secciones implícito por filesystem; más magia para un MVP de 1 template.
- Effort: Medium

#### Opción 2C — DB-driven (templates como filas)

Tabla `templates` con `config jsonb` y `sections jsonb`.

- Pros: Crear templates sin deploy.
- Cons: Necesita UI de administración de templates, versionado, y validación extra; sobre-ingeniería para MVP que solo prueba `basic-event-v1`.
- Effort: High

> **Decisión**: **2A**. Probar el contrato `TemplateDefinition` con un solo template es la forma más barata de demostrar que el sistema funciona y es extensible.

---

### 3 — InvitationRenderer compartido (Server/Client boundary)

**Invariante**: `<InvitationRenderer event={draftEvent} preview />` en editor y `<InvitationRenderer event={publishedEvent} />` en pública deben compartir el mismo árbol de secciones. No dos implementaciones.

#### Opción 3A — Wrapper Server Component + islas Client (recomendada)

`InvitationRenderer` es **Server Component** que recibe `config: InvitationConfig` (datos puros, sin fetch). Renderiza layout + secciones estáticas en servidor. Las secciones interactivas (`Countdown`, `RSVPForm`, `GalleryLightbox`, `MusicPlayer`) son **Client Components** con `"use client"` y se hidratan solo ellas. El editor envuelve el mismo `InvitationRenderer` en un `Client` boundary que le pasa `draftConfig` desde Zustand.

```
app/[slug]/page.tsx (RSC) -> InvitationRenderer (RSC) -> Hero (RSC), Countdown ("use client"), Gallery ("use client"), RSVP ("use client")
app/(admin)/admin/events/[id]/edit/page.tsx ("use client", Zustand) -> InvitationRenderer (client boundary) -> mismo árbol
```

- Pros: Pública es RSC performante (HTML en streaming, `next/image`, `generateMetadata`); editor reutiliza el mismo renderer sin duplicar; islas hidratadas = JS mínimo; `InvitationRenderer` nunca hace queries (recibe datos) — testeable.
- Cons: Requiere cuidar el boundary: `InvitationRenderer` no puede usar hooks si es RSC; props deben ser serializables. Editor necesita wrapper `"use client"` que convierta `draftConfig` en props.
- Effort: Medium

#### Opción 3B — Todo Client (InvitationRenderer `"use client"`)

Un solo componente client renderizado en ambos lugares.

- Pros: Simplicidad mental (un solo modo).
- Cons: Pública pierde beneficios RSC (todo JS, peor TTFB/LCP, `generateMetadata` separado); SEO más débil; contradice criterio de rendimiento del MVP.
- Effort: Low (pero deuda inmediata)

#### Opción 3C — Dos renderers (uno para editor, uno para pública)

Implementaciones separadas que "se parecen".

- Pros: Cada uno optimizado a su contexto.
- Cons: Divergencia garantizada; viola explícitamente el requisito del spec; doble mantenimiento.
- Effort: High (a largo plazo)

> **Decisión**: **3A**. Es el único que cumple "datos entran, UI sale" + RSC para pública + preview instantáneo en editor.

---

### 4 — Estado Zustand del editor

#### Opción 4A — Single store con slices + update granular (recomendada)

Un `create<EditorState>()` con `event, draftConfig, isDirty, isSaving, updateSection(path, value)` + selectors shallow. Componentes de panel suscritos solo a su slice (`useEditorStore(s => s.draftConfig.hero)`). Guardar = `PUT /api/events/:id` o Server Action con `draft_config` completo. Sin persistencia por input.

- Pros: Preview inmediato (Zustand notify = re-render de `InvitationRenderer`); evita N requests; simple de razonar; compatible con RHF (`useForm` + `watch` -> `updateSection`).
- Cons: Requiere disciplina de selectors para no re-renderizar todo el editor en cada keystroke.
- Effort: Low-Medium

#### Opción 4B — Zustand + `persist` + debounce autosave

Autosave cada N segundos o tras debounce de 800ms.

- Pros: Menos riesgo de pérdida por cierre accidental.
- Cons: Complejidad (cancelar debounce al publicar, manejar conflictos, feedback de "guardando…"); no pedido como must en MVP; puede ocultar el modelo mental explícito Guardar/Publicar.
- Effort: Medium

#### Opción 4C — RHF como fuente única (sin Zustand)

Cada panel es un `useForm`, preview lee `watch()` del form.

- Pros: Menos librerías (solo RHF).
- Cons: Preview acoplado al form; difícil compartir estado entre paneles desacoplados; validación Zod por sección más incómoda; no hay `isDirty` global limpio.
- Effort: Medium (y peor DX)

> **Decisión**: **4A** sin autosave en MVP. Autosave se deja como enhancement documentado (feature flag) si el feedback lo pide. Botón Guardar explícito + `beforeunload` warning si `isDirty`.

---

### 5 — Storage: paths y aislamiento

#### Opción 5A — Aislamiento lógico por evento (recomendada)

Bucket `invitation-assets` (público, para imágenes de invitaciones) con prefijo `events/{eventId}/gallery/{uuid}.{ext}`, `events/{eventId}/hero/{uuid}.{ext}`. Helpers en `lib/storage/paths.ts` generan y validan paths. RLS: lectura pública, escritura solo si `auth.uid()` es owner del evento (o sin auth en MVP si admin no tiene login aún — documentar).

- Pros: Listar/borrar assets de un evento es trivial (`list(events/{id}/)`); no colisiones entre eventos; extensible a `events/{id}/music/`; URLs estables `https://<project>.supabase.co/storage/v1/object/public/invitation-assets/events/...`.
- Cons: Requiere crear bucket + políticas; si se borra un evento, hay que garbage-collect Storage (no cascada automática).
- Effort: Low

#### Opción 5B — Bucket por tipo (`gallery/`, `hero/`) sin prefijo de evento

- Pros: Simple al inicio.
- Cons: Sin aislamiento; listar "mis imágenes" requiere metadata extra; colisiones de nombre; difícil borrar todo lo de un evento.
- Effort: Low (pero peor a medio plazo)

> **Decisión**: **5A**. Añadir `lib/storage/paths.ts` como única fuente de prefijos evita drift.

---

### 6 — Routing: `/[slug]` público vs `/admin` conflicto

#### Opción 6A — Route Groups + validación de slug + `notFound()` (recomendada)

Estructura:
```
app/
  (admin)/admin/...        # /admin, /admin/events, /admin/events/[id]/edit
  [slug]/page.tsx          # /{slug} público
  _components/             # o components/ fuera de app
```

`[slug]/page.tsx` hace: `const event = await getPublishedEventBySlug(slug)`; si `slug` está en blocklist (`admin`, `api`, `_next`, `favicon.ico`, `supabase`) → `notFound()`. Validación Zod de slug en creación: `^[a-z0-9]+(?:-[a-z0-9]+)*$`, 3-60 chars, único (índice `UNIQUE` en DB). Middleware no reescribe `/admin`.

- Pros: URLs limpias `/valentina-xv` sin prefijo; sin Vercel por invitación; extensible a dominios custom (añadir `domain` nullable sin cambiar routing).
- Cons: Debe mantenerse blocklist; riesgo de colisión futura si se añade `/blog` — mitigable con validación en creación.
- Effort: Low

#### Opción 6B — Prefijo `/i/[slug]` o `/inv/[slug]`

- Pros: Cero colisión.
- Cons: URLs menos memorables; contradice spec (`/[slug]` explícito).
- Effort: Low (pero incumple spec)

#### Opción 6C — Subdominio por invitación (`{slug}.novi.app`)

- Pros: Aislamiento total.
- Cons: Requiere wildcard DNS + Vercel wildcard + SSL; fuera de MVP; contradice "única app Next.js".
- Effort: High

> **Decisión**: **6A** con blocklist + validación + índice único. Documentar en spec que `/[slug]` es reservado y que futuros paths top-level deben añadirse a la blocklist.

---

### Síntesis de decisiones recomendadas

| Dimensión | Decisión | Rationale en una línea |
|---|---|---|
| Modelo draft/published | `jsonb` dual + columnas mínimas | Publicación atómica, evolución sin migraciones |
| Templates | Registro tipado `templates/registry.ts` | Tipado, extensible, prueba el sistema con 1 template |
| Renderer | RSC wrapper + islas Client | Pública performante, preview compartido, sin duplicación |
| Zustand | Single store + slices + Guardar explícito | Preview instantáneo, sin N requests, sin autosave prematuro |
| Storage | `events/{eventId}/gallery|hero/` | Aislamiento lógico, GC por evento, URLs estables |
| Routing | `(admin)` + `[slug]` + blocklist | URLs limpias, sin Vercel por invitación, extensible |

---

## Recommendation

**Avanzar a `sdd-propose` con las decisiones 1A + 2A + 3A + 4A + 5A + 6A** como base del proposal.

Orden de implementación que minimiza riesgo (para `sdd-tasks`):

1. **Scaffolding + Supabase** (migrations, RLS, Storage bucket, seed `basic-event-v1`) — desbloquea todo.
2. **Data layer** (`lib/supabase/*`, `lib/validation/*`, `lib/slug.ts`) — tipos + Zod compartidos.
3. **Templates + InvitationRenderer** (RSC + secciones estáticas primero, islas después) — demuestra el contrato.
4. **Página pública `/[slug]`** (RSC, `generateMetadata`, 404/pending) — valida el flujo de lectura `published_config`.
5. **Editor** (Zustand + paneles RHF + preview + Guardar) — valida escritura `draft_config`.
6. **Publicación** (validar → copiar `draft`→`published` → `status=published`) — cierra el invariante.
7. **Gallery/Storage + Theme** — pulido final antes de verify.

**Stack**: No introducir tecnologías fuera de `openspec/config.yaml:stack_constraints.allowed`. `@supabase/ssr` es la única adición implícita (ya contemplada como parte de Supabase). `next/image` + `remotePatterns` cubre optimización sin librería extra.

---

## Risks

- **R1 — jsonb drift**: Si Zod y el shape real de `draft_config` divergen, el renderer rompe en runtime. Mitigación: Zod como fuente única, `InvitationConfig` inferido (`z.infer`), validación en Server Action antes de `UPDATE`, tests de contrato para `basic-event-v1`.
- **R2 — Colisión de slug con rutas futuras**: Añadir `/blog` o `/pricing` sin actualizar blocklist haría que un slug los oculte. Mitigación: validación en creación + test que falla si se añade una ruta top-level sin actualizar `lib/slug.ts:blocklist`.
- **R3 — Storage RLS sin Auth en MVP**: Si admin es público en MVP (sin login), cualquiera podría subir a cualquier `events/{id}/`. Mitigación: documentar en proposal que MVP asume admin trusted; diseñar RLS para que al añadir Auth solo haya que activar la política (no migrar paths).
- **R4 — Hidratación excesiva**: Marcar `InvitationRenderer` entero como `"use client"` por comodidad mataría el rendimiento de la pública. Mitigación: lint rule / review checklist "¿este componente necesita ser client?" + islas explícitas.
- **R5 — Gallery sin límite**: Subir 50 imágenes de 8MB rompe Storage + LCP. Mitigación: límite MVP (ej. 12 imágenes, 5MB c/u, validado en cliente + Storage policy) + compresión en cliente antes de upload (opcional, documentar como enhancement).
- **R6 — Copia draft→published no atómica**: Si publicación hace `SELECT` + `UPDATE` separados, concurrent publish puede perder datos. Mitigación: `UPDATE events SET published_config = draft_config, status='published', published_at=now() WHERE id=:id` en una sola query (o RPC).
- **R7 — Scaffolding pendiente**: Sin `package.json`, estimaciones de bundle / build no son verificables aún. Mitigación: primera tarea de `sdd-tasks` debe ser scaffolding + `pnpm build` verde antes de features.
- **R8 — Review budget 400 líneas**: El MVP completo excede 400 líneas. Mitigación: `sdd-tasks` debe proponer **chained PRs** (ej. PR1 scaffolding+DB, PR2 renderer+templates+pública, PR3 editor+Zustand, PR4 publish+storage+theme) y `delivery_strategy: ask-always` lo fuerza.

---

## Ready for Proposal

**Yes** — con 2 preguntas abiertas para resolver en `sdd-propose` (no bloquean el avance):

1. **Auth del admin en MVP**: ¿`/admin` es público en MVP o se exige Supabase Auth desde día 1? Recomendación explore: **público con warning** para no bloquear el flujo de 12 pasos, pero RLS y middleware diseñados para activar Auth sin migración. Confirmar con stakeholder.
2. **Límites de Gallery y validación de publicación**: ¿cuántas imágenes máximo, tamaño máximo, y qué campos son requeridos para publicar (ej. `eventDate` + `hero.title` obligatorios)? Propuesta: 12 imágenes / 5MB + validación Zod `publishableSchema` (si falta, botón Publicar deshabilitado con tooltip).
3. **Música / audio**: ¿entra en MVP o es enhancement? Spec menciona "Música" como isla a hidratar pero no como criterio de aceptación. Recomendación: **fuera de MVP**, dejar `sections: [..., 'music']` opcional en `basic-event-v1` sin UI de upload.

**Next**: `sdd-propose` — debe tomar estas 6 decisiones como input, definir scope MVP cerrado, y explicitar el plan de chained PRs para respetar el budget de 400 líneas.

---

## Appendix — Flujo de datos objetivo (para `sdd-design`)

```
Supabase (events.draft_config jsonb) 
  -> Server Action / Route Handler (Zod validate)
    -> Zustand (draftConfig, optimistic)
      -> InvitationRenderer (RSC wrapper + client islands)
        -> UI (Hero, Countdown, Gallery, RSVP...)

Publicación:  draft_config --(atomic UPDATE)--> published_config + status='published'
Pública:      Supabase (published_config) -> RSC -> HTML streaming (solo islas hidratadas)
```

**Validación cruzada con criterios de aceptación (12 pasos)**:

| Paso | Capa que lo cubre | Validación |
|---|---|---|
| crear evento, seleccionar template | `app/(admin)/admin/events` + `templates/registry` | — |
| abrir editor | `(admin)/admin/events/[id]/edit` + Zustand load | — |
| cambiar nombre/fecha/ubicación | Panel Información (RHF+Zod -> Zustand) | preview inmediato |
| subir imágenes | `lib/storage/paths` + Storage bucket | `events/{id}/gallery/` |
| preview inmediato | Zustand -> InvitationRenderer (preview) | sin request |
| guardar draft | Server Action `UPDATE draft_config` | — |
| recargar conserva cambios | `SELECT draft_config` en load | — |
| publicar | `UPDATE published_config = draft_config` atómico | validar antes |
| abrir /{slug} | `app/[slug]/page.tsx` RSC | solo published |
| modificar draft sin alterar pública | draft vs published separados | — |
| republicar y ver cambios | re-UPDATE published_config | — |

---

*Generado por `sdd-explore` (muse-spark-1.2-contributor) — 2026-08-20. Artefacto versionable en `openspec/changes/novi-mvp-invitaciones/exploration.md` + réplica Engram `sdd/novi-mvp-invitaciones/explore`.*
