# Design: novi-mvp-invitaciones

## Technical Approach

**Supabase → Event (Zod) → InvitationConfig → templateRegistry → InvitationRenderer → UI.** 1 renderer: pública RSC (`published_config`) y editor (`draft_config` Zustand). Dual jsonb = publish atómico; registry `as const` sin tabla; RSC+islas = SEO. Cubre 4 specs.

Capas: `PostgreSQL/Storage` → `Actions` → `Zod` → `Registry` → `RSC/islas`.

## Architecture Decisions

### Dual JSONB + Zod

| Opción | Tradeoff | Decisión |
|---|---|---|
| Columnas normalizadas | Queryable, migración/campo | Rechazada |
| **jsonb dual + `z.object({event,hero,countdown,gallery,location,rsvp,theme})`** | Sin migraciones, 1 UPDATE | **Elegida** |
| Híbrida | Fuente ambigua | Rechazada |

`lib/validation/invitation.ts` `z.infer` en Actions/Editor/Renderer; solo `slug/status/template/published_at` columnas reales.

### Registry string key

| Opción | Tradeoff | Decisión |
|---|---|---|
| Tabla `templates` | Requiere admin UI | Rechazada |
| **`const templateRegistry={"basic-event-v1":BasicEventTemplate} as const` + `CHECK`** | `TemplateId=keyof registry`, sin FK | **Elegida** |

### RSC puro + islas

| Opción | Tradeoff | Decisión |
|---|---|---|
| Todo client / 2 renderers | Pierde streaming / diverge | Rechazadas |
| **`InvitationRenderer({config,preview?})` sin queries; 4 RSC + 3 client** | Misma árbol, JS mínimo | **Elegida** |

Pública `published_config→Renderer`; editor `Zustand→Renderer preview`.

### Zustand single store

| Opción | Tradeoff | Decisión |
|---|---|---|
| RHF solo / autosave | `isDirty` sucio / complejidad | Rechazadas |
| **`create<EditorState>` slices shallow + `updateSection` + `isDirty/beforeunload`** | Preview <100ms | **Elegida** |

### Storage aislado

| Opción | Tradeoff | Decisión |
|---|---|---|
| Bucket por tipo | Colisiones | Rechazada |
| **`invitation-assets` + `events/{id}/gallery|hero/{uuid}.{ext}`** `paths.ts` + `remotePatterns` | `list(id/)` trivial, 12/5MB | **Elegida** |

## Data Flow

```
Supabase → Actions → Zustand(draft)→Renderer preview→editor
                └→ app/[slug]/RSC(published)→Renderer→pública
 templateRegistry["basic-event-v1"].sections ordena Hero/Countdown/...
```

**Create:** `createEvent` → `slug+UNIQUE` → `insert draft`. **Edit:** `draft→updateSection→preview → UPDATE draft`. **Publish:** `publishableSchema` → `UPDATE published_config=draft_config`. **Public:** `GET /[slug] → blocklist?404 → SELECT published → Renderer`.

## File Changes

| File | Action | Desc |
|------|--------|------|
| `supabase/migrations/20260820000001_events.sql` | Create | tabla+índices+RLS+bucket |
| `lib/supabase/{client,server,middleware}.ts` | Create | `@supabase/ssr` |
| `lib/validation/invitation.ts` | Create | `InvitationConfigSchema` + `publishableSchema` |
| `lib/validation/event.ts` | Create | `eventSchema` |
| `lib/slug.ts` | Create | `generateSlug/isBlockedSlug` blocklist |
| `lib/storage/{paths,upload}.ts` | Create | `galleryPath/heroPath` 12/5MB |
| `templates/registry.ts` + `basic-event-v1/*` | Create | `registry as const` |
| `components/invitations/InvitationRenderer.tsx` | Create | RSC puro |
| `components/invitations/sections/*` | Create | 4 RSC + 3 client |
| `stores/editorStore.ts` | Create | Zustand |
| `app/(admin)/**` | Create | admin + `[id]/edit` |
| `app/[slug]/page.tsx` | Create | RSC 404/metadata |
| `middleware.ts` | Create | refresh sesión |
| `next.config.ts` / `.env.example` | Modify | `remotePatterns` / bucket |

## Interfaces / Contracts

```ts
export const InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme });
export type InvitationConfig = z.infer<typeof InvitationConfigSchema>;
export const publishableSchema = InvitationConfigSchema.refine(v=>!!v.event.date && !!v.hero.title.trim());
export const templateRegistry = { "basic-event-v1": BasicEventTemplate } as const;
export type TemplateId = keyof typeof templateRegistry;
export function InvitationRenderer({config, preview}: {config: InvitationConfig; preview?: boolean}) {}
// Actions: createEvent, updateDraftConfig, publishEvent (Zod, publish atómico)
```

**Data model** `events(id uuid pk, slug text unique check regex 3-60, name, type, template check 'basic-event-v1', status check draft/published, draft_config jsonb not null default '{}', published_config jsonb, created_at/updated_at/published_at timestamptz)`.

**RLS:** `enable RLS`; MVP `FOR ALL USING (true)` + `TODO auth.uid()=owner`; pública `WHERE status='published'` anon; Storage read public, write owner preparada. Al añadir Auth → `owner uuid`.

**Validación:** slug blocklist `admin,api,_next,favicon.ico,supabase,login,events` + UNIQUE; gallery `.max(12)` + 5MB/MIME; publish `eventDate`+`hero.title`.

## Testing Strategy

| Layer | Qué | Cómo |
|-------|-----|------|
| Unit | Schema round-trip, slug, paths | vitest |
| Integration | Actions Zod, publish atómico, Renderer puro | testing-library + msw |
| E2E | 14 pasos crear→publish→/[slug]→draft sin leak→404 | playwright |

Gate `pnpm build` drift.

## Migration / Rollout

Migración única greenfield. Rollback `drop table + delete bucket + git revert`. Chained PRs `ask-always` 400 líneas: PR1 DB+scaffold, PR2 registry+Renderer+pública, PR3 editor, PR4 publish+storage.

## Open Questions

- [ ] Admin trusted vs Auth día 1 — confirmar antes PR1
- [ ] Compresión gallery cliente (enhancement)
- [ ] Música fuera MVP

## Trazabilidad a Specs

| Spec | Diseño |
|------|--------|
| `event-management` CHECK | `CHECK template` + `registry` |
| Dual JSONB + Zod | `draft/published_config` + `InvitationConfigSchema` |
| Slug/UNIQUE/blocklist | `lib/slug.ts` + `UNIQUE` + `isBlockedSlug` |
| Status + publish atómico | `CHECK status` + `UPDATE SET published_config=draft_config` |
| Registry + basic-event-v1 | `renderOrder [hero,countdown,eventInfo,gallery,location,rsvp,footer]` |
| Renderer puro + islas | 4 RSC + 3 client |
| Editor Zustand | `stores/editorStore` + `updateDraftConfig` solo draft |
| Gallery paths | `events/{id}/gallery|hero` |
| Pública RSC 404/metadata | `app/[slug]/page.tsx` + `generateMetadata` |
| 14-step e2e | Secuencias + `pnpm build` |

## References

Proposal, Exploration 1A-6A, specs 4 dominios, ADR 0001.
