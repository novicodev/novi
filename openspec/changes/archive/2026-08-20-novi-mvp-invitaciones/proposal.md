# Proposal: novi-mvp-invitaciones

## Intent
MVP invitaciones: crear→editar→publicar (draft→published)→ver `/{slug}` RSC. Valida dual-jsonb y renderer compartido.

## Scope

### In Scope
- Event `id,slug,name,type,template_id,status,draft_config/published_config,created_at,updated_at,published_at` + Zod única
- `basic-event-v1` (Hero,Countdown,EventInfo,Gallery,Location,RSVP,Footer) + registry tipado
- `InvitationRenderer` RSC wrapper + islas (Countdown,RSVP,Gallery)
- Editor `/admin/events/[id]/edit` Zustand (Supabase→draft→preview→save)
- Pública `/[slug]` RSC solo `published_config`, 404, metadata
- Storage `events/{id}/gallery|hero/{uuid}` bucket `invitation-assets`
- Routing Route Groups `(admin)` + `[slug]` + blocklist `lib/slug.ts`
- Migraciones Supabase (tabla, UNIQUE slug, RLS, bucket)

### Out of Scope
- Dominios custom, Canva, multi-template, auth/roles, música, analytics, pagos

## Capabilities

### New Capabilities
- `event-management`: Event + slug + status + dual jsonb + Zod
- `invitation-template`: registry + basic-event-v1
- `invitation-editor`: Zustand+RHF+preview+publish
- `public-invitation`: RSC+islas+blocklist+Storage

### Modified Capabilities
- None

## Approach
1A+2A+3A+4A+5A+6A. Supabase→Event→Invitation(Zod)→Renderer→UI. Renderer sin queries. Publish `UPDATE SET published_config=draft_config`. Zustand single store, sin autosave.

## Alternatives Considered
- Normalizado vs jsonb → descartado (migraciones)
- Glob vs registro → tipado débil
- Todo client vs RSC+islas → TTFB
- Autosave vs explícito → complejidad

## Affected Areas

| Area | Impact | Desc |
|------|--------|------|
| `supabase/migrations/*`, `lib/supabase/*` | New | tabla, RLS, bucket |
| `lib/validation/*`, `lib/slug.ts`, `lib/storage/*` | New | Zod, blocklist, paths |
| `templates/*`, `components/invitations/*` | New | registry, Renderer+secciones |
| `stores/editorStore.ts`, `app/(admin)/**`, `app/[slug]/*` | New | Zustand, admin, pública |

## Risks

| Risk | Like | Mitigación |
|------|------|------------|
| Drift Zod | Med | Zod única + Server Action |
| Slug colisión | Med | Blocklist+regex+test |
| RLS sin Auth | Med | Owner-only preparada |
| Hidratación | Low | Islas explícitas |
| Gallery ilimitada | Med | 12/5MB |
| Publish race | Low | UPDATE atómico |

## Rollback Plan
DB down/reset, git revert (pública aislada published), Vercel rollback, GC Storage manual.

## Rollout
Chained PRs 400 líneas (ask-always): PR1 scaffolding+DB, PR2 renderer+pública, PR3 editor, PR4 publish+storage.

## Documentation Impact

### Architecture Docs
- [x] Update: `openspec/specs/*`, `README.md`

### ADR
- [x] Create ADR: `jsonb dual + RSC + Zustand`

### Feature Documentation
- [x] Update: `features/invitations/README.md`

### Other Documentation
- [x] Update: `.env.example`, `next.config.ts`

## Dependencies
Supabase `@supabase/ssr`, bucket, RLS; Node26/pnpm; `shadcn/ui`; sin `prisma/redux`.

## Open Questions
- Admin trusted vs Auth → trusted+RLS listo
- Gallery 12/5MB, publish requiere `eventDate+hero.title`
- Música fuera MVP

## Success Criteria
- [ ] Crear evento draft lista
- [ ] Editar → preview + isDirty
- [ ] Guardar → conserva draft
- [ ] Publicar → Zod + atómico + published_at
- [ ] `/{slug}` solo published, 404/blocklist
- [ ] Draft post-publish no afecta pública
- [ ] Assets `events/{id}/...` + límite
- [ ] `pnpm build` sin drift
